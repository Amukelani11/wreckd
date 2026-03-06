import React, { useEffect, useState } from 'react';
import {
    View,
    Text,
    ScrollView,
    KeyboardAvoidingView,
    Platform,
    TouchableOpacity,
    StyleSheet,
    SafeAreaView,
    Modal,
} from 'react-native';
import { router } from 'expo-router';
import { ArrowLeft, CaretDown, CaretUp } from 'phosphor-react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { colors, typography, fontSize, spacing, borderRadius } from '../../src/theme';
import { useAuth } from '../../src/contexts/AuthContext';
import { SA_PROVINCES } from '../../src/types';
import Button from '../../src/components/Button';
import Input from '../../src/components/Input';

const PENDING_VERIFICATION_EMAIL_KEY = 'pending_verification_email';

export default function SignupScreen() {
    const { signUp, verifyEmailCode, resendSignupCode } = useAuth();
    const [fullName, setFullName] = useState('');
    const [email, setEmail] = useState('');
    const [phone, setPhone] = useState('');
    const [password, setPassword] = useState('');
    const [province, setProvince] = useState('');
    const [showProvinces, setShowProvinces] = useState(false);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const [showCodeModal, setShowCodeModal] = useState(false);
    const [emailCode, setEmailCode] = useState('');
    const [codeError, setCodeError] = useState('');
    const [verifyingCode, setVerifyingCode] = useState(false);
    const [resendingCode, setResendingCode] = useState(false);
    const [pendingVerificationEmail, setPendingVerificationEmail] = useState('');

    useEffect(() => {
        const loadPendingVerificationEmail = async () => {
            const savedEmail = await AsyncStorage.getItem(PENDING_VERIFICATION_EMAIL_KEY);
            if (savedEmail) {
                setPendingVerificationEmail(savedEmail);
                setEmail(savedEmail);
                setShowCodeModal(true);
            }
        };

        loadPendingVerificationEmail();
    }, []);

    const handleSignup = async () => {
        if (!fullName.trim() || !email.trim() || !password.trim()) {
            setError('Please fill in all required fields');
            return;
        }
        if (password.length < 6) {
            setError('Password must be at least 6 characters');
            return;
        }

        setLoading(true);
        setError('');

        const { error: authError, needsEmailVerification } = await signUp(
            email.trim(),
            password,
            fullName.trim(),
            phone.trim(),
            province
        );

        if (authError) {
            setError(authError.message);
        } else {
            if (needsEmailVerification) {
                await AsyncStorage.setItem(PENDING_VERIFICATION_EMAIL_KEY, email.trim());
                setPendingVerificationEmail(email.trim());
                setEmailCode('');
                setCodeError('');
                setShowCodeModal(true);
            } else {
                router.replace('/(tabs)');
            }
        }

        setLoading(false);
    };

    const handleVerifyCode = async () => {
        if (emailCode.trim().length < 6) {
            setCodeError('Enter the 6-digit code sent to your email');
            return;
        }

        setVerifyingCode(true);
        setCodeError('');

        const { error: verifyError } = await verifyEmailCode(
            pendingVerificationEmail || email.trim(),
            emailCode.trim()
        );

        if (verifyError) {
            setCodeError(verifyError.message);
        } else {
            await AsyncStorage.removeItem(PENDING_VERIFICATION_EMAIL_KEY);
            setPendingVerificationEmail('');
            setShowCodeModal(false);
            router.replace('/(tabs)');
        }

        setVerifyingCode(false);
    };

    const handleResendCode = async () => {
        setResendingCode(true);
        setCodeError('');

        const { error: resendError } = await resendSignupCode(
            pendingVerificationEmail || email.trim()
        );
        if (resendError) {
            setCodeError(resendError.message);
        }

        setResendingCode(false);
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
                        <Text style={styles.tagline}>Join SA's salvage car community</Text>
                    </View>

                    <View style={styles.form}>
                        <Text style={styles.formTitle}>Create account</Text>

                        {error ? (
                            <View style={styles.errorBox}>
                                <Text style={styles.errorText}>{error}</Text>
                            </View>
                        ) : null}

                        <Input
                            label="Full Name *"
                            placeholder="John Doe"
                            value={fullName}
                            onChangeText={setFullName}
                            autoCapitalize="words"
                        />

                        <Input
                            label="Email *"
                            placeholder="you@email.com"
                            keyboardType="email-address"
                            autoCapitalize="none"
                            value={email}
                            onChangeText={setEmail}
                        />

                        <Input
                            label="Phone Number"
                            placeholder="082 123 4567"
                            keyboardType="phone-pad"
                            value={phone}
                            onChangeText={setPhone}
                        />

                        <Input
                            label="Password *"
                            placeholder="Minimum 6 characters"
                            secureTextEntry
                            value={password}
                            onChangeText={setPassword}
                        />

                        <View style={styles.provinceContainer}>
                            <Text style={styles.inputLabel}>PROVINCE</Text>
                            <TouchableOpacity
                                style={styles.provinceButton}
                                onPress={() => setShowProvinces(!showProvinces)}
                            >
                                <Text
                                    style={[
                                        styles.provinceButtonText,
                                        !province && styles.provincePlaceholder,
                                    ]}
                                >
                                    {province || 'Select province'}
                                </Text>
                                {showProvinces ? (
                                    <CaretUp size={14} color={colors.textTertiary} weight="bold" />
                                ) : (
                                    <CaretDown size={14} color={colors.textTertiary} weight="bold" />
                                )}
                            </TouchableOpacity>

                            {showProvinces && (
                                <View style={styles.provinceList}>
                                    {SA_PROVINCES.map((p) => (
                                        <TouchableOpacity
                                            key={p}
                                            style={[
                                                styles.provinceItem,
                                                province === p && styles.provinceItemActive,
                                            ]}
                                            onPress={() => {
                                                setProvince(p);
                                                setShowProvinces(false);
                                            }}
                                        >
                                            <Text
                                                style={[
                                                    styles.provinceItemText,
                                                    province === p && styles.provinceItemTextActive,
                                                ]}
                                            >
                                                {p}
                                            </Text>
                                        </TouchableOpacity>
                                    ))}
                                </View>
                            )}
                        </View>

                        <View style={styles.termsRow}>
                            <Text style={styles.termsText}>
                                By creating an account, you agree to our{' '}
                                <Text style={styles.termsLink}>Terms of Use</Text> and{' '}
                                <Text style={styles.termsLink}>Privacy Policy</Text>
                            </Text>
                        </View>

                        <Button
                            title="Create Account"
                            onPress={handleSignup}
                            loading={loading}
                            fullWidth
                            size="lg"
                        />
                    </View>

                    <View style={styles.footer}>
                        <Text style={styles.footerText}>Already have an account?</Text>
                        <TouchableOpacity onPress={() => router.replace('/(auth)/login')}>
                            <Text style={styles.footerLink}> Log in</Text>
                        </TouchableOpacity>
                    </View>
                </ScrollView>
            </KeyboardAvoidingView>

            <Modal
                visible={showCodeModal}
                transparent
                animationType="slide"
                onRequestClose={() => {}}
            >
                <KeyboardAvoidingView
                    behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
                    style={styles.modalRoot}
                >
                    <View style={styles.modalBackdrop} />
                    <View style={styles.modalSheet}>
                        <View style={styles.modalHandle} />
                        <Text style={styles.modalTitle}>Enter email code</Text>
                        <Text style={styles.modalText}>
                            We sent a 6-digit verification code to{' '}
                            {pendingVerificationEmail || email.trim()}.
                        </Text>

                        <Input
                            label="Verification Code"
                            placeholder="123456"
                            keyboardType="number-pad"
                            value={emailCode}
                            onChangeText={setEmailCode}
                            maxLength={6}
                            autoCapitalize="none"
                            error={codeError || undefined}
                        />

                        <Button
                            title="Verify Email"
                            onPress={handleVerifyCode}
                            loading={verifyingCode}
                            fullWidth
                            size="lg"
                        />

                        <TouchableOpacity
                            style={styles.resendLink}
                            onPress={handleResendCode}
                            disabled={resendingCode}
                        >
                            <Text style={styles.resendText}>
                                {resendingCode ? 'Sending...' : 'Resend code'}
                            </Text>
                        </TouchableOpacity>
                    </View>
                </KeyboardAvoidingView>
            </Modal>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background },
    flex: { flex: 1 },
    content: {
        paddingHorizontal: spacing.xl,
        paddingBottom: spacing['4xl'],
    },
    header: {
        paddingTop: spacing.lg,
        marginBottom: spacing['2xl'],
    },
    backButton: { marginBottom: spacing.xl },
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
    },
    form: { gap: spacing.xs },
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
    inputLabel: {
        ...typography.bodyMedium,
        fontSize: fontSize.sm,
        color: colors.textSecondary,
        marginBottom: spacing.xs,
        textTransform: 'uppercase',
        letterSpacing: 0.5,
    },
    provinceContainer: {
        marginBottom: spacing.base,
    },
    provinceButton: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        backgroundColor: colors.surfaceMuted,
        borderRadius: borderRadius.md,
        paddingHorizontal: spacing.base,
        height: 52,
        borderWidth: 1.5,
        borderColor: 'transparent',
    },
    provinceButtonText: {
        ...typography.body,
        fontSize: fontSize.base,
        color: colors.textPrimary,
    },
    provincePlaceholder: {
        color: colors.textTertiary,
    },
    provinceList: {
        backgroundColor: colors.surface,
        borderRadius: borderRadius.md,
        marginTop: spacing.xs,
        borderWidth: 1,
        borderColor: colors.border,
        overflow: 'hidden',
    },
    provinceItem: {
        paddingHorizontal: spacing.base,
        paddingVertical: spacing.md,
        borderBottomWidth: 1,
        borderBottomColor: colors.borderLight,
    },
    provinceItemActive: {
        backgroundColor: colors.primaryLight,
    },
    provinceItemText: {
        ...typography.body,
        fontSize: fontSize.base,
        color: colors.textPrimary,
    },
    provinceItemTextActive: {
        color: colors.primary,
        ...typography.bodyMedium,
    },
    termsRow: {
        marginVertical: spacing.base,
    },
    termsText: {
        ...typography.body,
        fontSize: fontSize.sm,
        color: colors.textSecondary,
        lineHeight: 20,
    },
    termsLink: {
        color: colors.primary,
        ...typography.bodyMedium,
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
    modalRoot: {
        flex: 1,
        justifyContent: 'flex-end',
    },
    modalBackdrop: {
        ...StyleSheet.absoluteFillObject,
        backgroundColor: 'rgba(0,0,0,0.28)',
    },
    modalSheet: {
        backgroundColor: colors.surface,
        borderTopLeftRadius: borderRadius.xl,
        borderTopRightRadius: borderRadius.xl,
        paddingHorizontal: spacing.xl,
        paddingTop: spacing.md,
        paddingBottom: spacing['3xl'],
        minHeight: 320,
    },
    modalHandle: {
        width: 48,
        height: 5,
        borderRadius: borderRadius.full,
        backgroundColor: colors.border,
        alignSelf: 'center',
        marginBottom: spacing.lg,
    },
    modalTitle: {
        ...typography.heading,
        fontSize: fontSize.xl,
        color: colors.textPrimary,
        marginBottom: spacing.xs,
    },
    modalText: {
        ...typography.body,
        fontSize: fontSize.base,
        color: colors.textSecondary,
        lineHeight: 22,
        marginBottom: spacing.lg,
    },
    resendLink: {
        alignSelf: 'center',
        marginTop: spacing.base,
    },
    resendText: {
        ...typography.bodySemiBold,
        fontSize: fontSize.sm,
        color: colors.primary,
    },
});
