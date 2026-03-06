import React, { useState } from 'react';
import {
    View,
    Text,
    ScrollView,
    KeyboardAvoidingView,
    Platform,
    TouchableOpacity,
    StyleSheet,
    SafeAreaView,
} from 'react-native';
import { router } from 'expo-router';
import { ArrowLeft } from 'phosphor-react-native';
import { colors, typography, fontSize, spacing, borderRadius } from '../../src/theme';
import { useAuth } from '../../src/contexts/AuthContext';
import Button from '../../src/components/Button';
import Input from '../../src/components/Input';

export default function LoginScreen() {
    const { signIn } = useAuth();
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');

    const handleLogin = async () => {
        if (!email.trim() || !password.trim()) {
            setError('Please fill in all fields');
            return;
        }

        setLoading(true);
        setError('');

        const { error: authError } = await signIn(email.trim(), password);

        if (authError) {
            setError(authError.message);
        } else {
            router.replace('/(tabs)');
        }

        setLoading(false);
    };

    return (
        <SafeAreaView style={styles.container}>
            <KeyboardAvoidingView
                behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
                style={styles.flex}
            >
                <ScrollView
                    contentContainerStyle={styles.content}
                    keyboardShouldPersistTaps="handled"
                >
                    <View style={styles.header}>
                        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
                            <ArrowLeft size={22} color={colors.textPrimary} weight="bold" />
                        </TouchableOpacity>
                        <Text style={styles.logo}>WRECKD</Text>
                        <Text style={styles.tagline}>SA's home for damaged{`\n`}and project cars</Text>
                    </View>

                    <View style={styles.form}>
                        <Text style={styles.formTitle}>Welcome back</Text>

                        {error ? (
                            <View style={styles.errorBox}>
                                <Text style={styles.errorText}>{error}</Text>
                            </View>
                        ) : null}

                        <Input
                            label="Email"
                            placeholder="you@email.com"
                            keyboardType="email-address"
                            autoCapitalize="none"
                            value={email}
                            onChangeText={setEmail}
                        />

                        <Input
                            label="Password"
                            placeholder="Enter your password"
                            secureTextEntry
                            value={password}
                            onChangeText={setPassword}
                        />

                        <TouchableOpacity style={styles.forgotLink}>
                            <Text style={styles.forgotText}>Forgot password?</Text>
                        </TouchableOpacity>

                        <Button
                            title="Log In"
                            onPress={handleLogin}
                            loading={loading}
                            fullWidth
                            size="lg"
                        />
                    </View>

                    <View style={styles.footer}>
                        <Text style={styles.footerText}>Do not have an account?</Text>
                        <TouchableOpacity onPress={() => router.replace('/(auth)/signup')}>
                            <Text style={styles.footerLink}> Sign up</Text>
                        </TouchableOpacity>
                    </View>
                </ScrollView>
            </KeyboardAvoidingView>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: colors.background,
    },
    flex: {
        flex: 1,
    },
    content: {
        paddingHorizontal: spacing.xl,
        paddingBottom: spacing['4xl'],
    },
    header: {
        paddingTop: spacing.lg,
        marginBottom: spacing['3xl'],
    },
    backButton: {
        marginBottom: spacing.xl,
    },
    logo: {
        ...typography.heading,
        fontSize: 36,
        lineHeight: 36,
        color: colors.primary,
        letterSpacing: 3,
        marginBottom: spacing.sm,
        alignSelf: 'center',
    },
    tagline: {
        ...typography.body,
        fontSize: fontSize.base,
        color: colors.textSecondary,
        lineHeight: 22,
    },
    form: {
        gap: spacing.xs,
    },
    formTitle: {
        ...typography.heading,
        fontSize: fontSize['2xl'],
        color: colors.textPrimary,
        marginBottom: spacing.lg,
    },
    errorBox: {
        backgroundColor: colors.dangerLight,
        padding: spacing.md,
        borderRadius: borderRadius.base,
        marginBottom: spacing.md,
    },
    errorText: {
        ...typography.body,
        fontSize: fontSize.sm,
        color: colors.danger,
    },
    forgotLink: {
        alignSelf: 'flex-end',
        marginBottom: spacing.lg,
    },
    forgotText: {
        ...typography.bodyMedium,
        fontSize: fontSize.sm,
        color: colors.primary,
    },
    footer: {
        flexDirection: 'row',
        justifyContent: 'center',
        marginTop: spacing['2xl'],
    },
    footerText: {
        ...typography.body,
        fontSize: fontSize.base,
        color: colors.textSecondary,
    },
    footerLink: {
        ...typography.bodySemiBold,
        fontSize: fontSize.base,
        color: colors.primary,
    },
});
