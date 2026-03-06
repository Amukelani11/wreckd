import React, { createContext, useContext, useEffect, useState } from 'react';
import { Session, User } from '@supabase/supabase-js';
import { supabase } from '../lib/supabase';
import { Profile } from '../types';

interface AuthContextType {
    session: Session | null;
    user: User | null;
    profile: Profile | null;
    isLoading: boolean;
    signUp: (
        email: string,
        password: string,
        fullName: string,
        phone: string,
        province: string
    ) => Promise<{ error: any; needsEmailVerification: boolean }>;
    signIn: (email: string, password: string) => Promise<{ error: any }>;
    verifyEmailCode: (email: string, code: string) => Promise<{ error: any }>;
    resendSignupCode: (email: string) => Promise<{ error: any }>;
    signOut: () => Promise<void>;
    refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
    const [session, setSession] = useState<Session | null>(null);
    const [profile, setProfile] = useState<Profile | null>(null);
    const [isLoading, setIsLoading] = useState(true);

    useEffect(() => {
        const hydrateSession = async () => {
            setIsLoading(true);
            const { data: { session } } = await supabase.auth.getSession();
            setSession(session);
            if (session?.user) {
                await fetchProfile(session.user);
            } else {
                setProfile(null);
            }
            setIsLoading(false);
        };

        hydrateSession();

        // Listen for auth changes
        const { data: { subscription } } = supabase.auth.onAuthStateChange(
            async (_event, session) => {
                setIsLoading(true);
                setSession(session);
                if (session?.user) {
                    await fetchProfile(session.user);
                } else {
                    setProfile(null);
                }
                setIsLoading(false);
            }
        );

        return () => subscription.unsubscribe();
    }, []);

    const fetchProfile = async (authUser: User) => {
        const { data } = await supabase
            .from('profiles')
            .select('*')
            .eq('id', authUser.id)
            .single();

        if (data) {
            setProfile(data);
            return;
        }

        const fallbackProfile: Profile = {
            id: authUser.id,
            full_name:
                authUser.user_metadata?.full_name ||
                authUser.email?.split('@')[0] ||
                'Account',
            phone: authUser.user_metadata?.phone || null,
            whatsapp_number: null,
            province: authUser.user_metadata?.province || null,
            avatar_url: null,
            created_at: authUser.created_at,
        };

        // Ensure the profile exists in the database so foreign keys (like on listings) don't fail
        await supabase.from('profiles').insert(fallbackProfile);

        setProfile(fallbackProfile);
    };

    const signUp = async (
        email: string,
        password: string,
        fullName: string,
        phone: string,
        province: string
    ) => {
        const { data, error } = await supabase.auth.signUp({
            email,
            password,
            options: {
                data: {
                    full_name: fullName,
                    phone,
                    province,
                },
            },
        });

        if (error) return { error, needsEmailVerification: false };

        // Create profile entry
        if (data.user) {
            await supabase.from('profiles').upsert({
                id: data.user.id,
                full_name: fullName,
                phone,
                province,
            });
        }

        return {
            error: null,
            needsEmailVerification: !data.session,
        };
    };

    const signIn = async (email: string, password: string) => {
        const { error } = await supabase.auth.signInWithPassword({
            email,
            password,
        });
        return { error };
    };

    const verifyEmailCode = async (email: string, code: string) => {
        const { error } = await supabase.auth.verifyOtp({
            email,
            token: code,
            type: 'signup',
        });
        return { error };
    };

    const resendSignupCode = async (email: string) => {
        const { error } = await supabase.auth.resend({
            type: 'signup',
            email,
        });
        return { error };
    };

    const signOut = async () => {
        await supabase.auth.signOut();
        setSession(null);
        setProfile(null);
    };

    const refreshProfile = async () => {
        if (session?.user) {
            await fetchProfile(session.user);
        }
    };

    return (
        <AuthContext.Provider
            value={{
                session,
                user: session?.user ?? null,
                profile,
                isLoading,
                signUp,
                signIn,
                verifyEmailCode,
                resendSignupCode,
                signOut,
                refreshProfile,
            }}
        >
            {children}
        </AuthContext.Provider>
    );
}

export function useAuth() {
    const context = useContext(AuthContext);
    if (!context) {
        throw new Error('useAuth must be used within an AuthProvider');
    }
    return context;
}
