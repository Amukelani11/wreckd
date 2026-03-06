import { useEffect, useState } from 'react';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';
import {
    useFonts,
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
} from '@expo-google-fonts/inter';
import {
    Rajdhani_600SemiBold,
    Rajdhani_700Bold,
} from '@expo-google-fonts/rajdhani';
import { AuthProvider } from '../src/contexts/AuthContext';
import { colors } from '../src/theme';

// Keep splash screen visible while fonts load
SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
    const [fontsLoaded] = useFonts({
        Inter_400Regular,
        Inter_500Medium,
        Inter_600SemiBold,
        Rajdhani_600SemiBold,
        Rajdhani_700Bold,
    });

    useEffect(() => {
        if (fontsLoaded) {
            SplashScreen.hideAsync();
        }
    }, [fontsLoaded]);

    if (!fontsLoaded) {
        return null;
    }

    return (
        <AuthProvider>
            <StatusBar style="dark" />
            <Stack
                screenOptions={{
                    headerShown: false,
                    contentStyle: { backgroundColor: colors.background },
                    animation: 'slide_from_right',
                }}
            >
                <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
                <Stack.Screen
                    name="(auth)"
                    options={{ headerShown: false, presentation: 'modal' }}
                />
                <Stack.Screen
                    name="listing/[id]"
                    options={{ headerShown: false, animation: 'slide_from_right' }}
                />
                <Stack.Screen
                    name="auction/[id]"
                    options={{ headerShown: false, animation: 'slide_from_right' }}
                />
                <Stack.Screen
                    name="conversation/[id]"
                    options={{ headerShown: false, animation: 'slide_from_right' }}
                />
                <Stack.Screen name="splash" options={{ headerShown: false }} />
                <Stack.Screen name="onboarding" options={{ headerShown: false }} />
            </Stack>
        </AuthProvider>
    );
}
