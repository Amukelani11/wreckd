import React from 'react';
import {
    View,
    Text,
    ScrollView,
    TouchableOpacity,
    StyleSheet,
    SafeAreaView,
    ActivityIndicator,
} from 'react-native';
import { router } from 'expo-router';
import {
    UserCircle,
    CarProfile,
    Heart,
    MagnifyingGlass,
    PencilSimple,
    Bell,
    Lock,
    Question,
    WarningCircle,
    FileText,
    ShieldCheck,
    SignOut,
    CaretRight,
    MapPin,
} from 'phosphor-react-native';
import { colors, typography, fontSize, spacing, borderRadius, shadows } from '../../src/theme';
import { useAuth } from '../../src/contexts/AuthContext';
import Avatar from '../../src/components/Avatar';
import Button from '../../src/components/Button';

export default function ProfileScreen() {
    const { user, profile, signOut, isLoading } = useAuth();

    if (isLoading) {
        return (
            <SafeAreaView style={styles.container}>
                <View style={styles.loadingState}>
                    <ActivityIndicator color={colors.primary} size="large" />
                </View>
            </SafeAreaView>
        );
    }

    if (!user) {
        return (
            <SafeAreaView style={styles.container}>
                <View style={styles.authPrompt}>
                    <UserCircle size={64} color={colors.primary} weight="duotone" />
                    <Text style={styles.authTitle}>Your Profile</Text>
                    <Text style={styles.authSubtitle}>
                        Sign in to manage your listings, saved cars, and account settings.
                    </Text>
                    <Button
                        title="Sign Up"
                        onPress={() => router.push('/(auth)/signup')}
                        size="lg"
                        fullWidth
                    />
                    <Button
                        title="Log In"
                        onPress={() => router.push('/(auth)/login')}
                        variant="outline"
                        size="lg"
                        fullWidth
                    />
                </View>
            </SafeAreaView>
        );
    }

    const formatDate = (dateStr: string) => {
        return new Date(dateStr).toLocaleDateString('en-ZA', {
            month: 'long',
            year: 'numeric',
        });
    };

    const displayName =
        profile?.full_name ||
        user.user_metadata?.full_name ||
        user.email?.split('@')[0] ||
        'Your Account';
    const displayProvince =
        profile?.province || user.user_metadata?.province || 'South Africa';
    const memberSince = profile?.created_at || user.created_at;

    const menuItems = [
        {
            title: 'My Activity',
            items: [
                { icon: CarProfile, label: 'My Listings', onPress: () => router.push('/profile/my-listings') },
                { icon: Heart, label: 'Saved Cars', onPress: () => router.push('/profile/saved') },
                { icon: MagnifyingGlass, label: 'Saved Searches', onPress: () => router.push('/profile/saved-searches') },
            ],
        },
        {
            title: 'Account',
            items: [
                { icon: PencilSimple, label: 'Edit Profile', onPress: () => { } },
                { icon: Bell, label: 'Notification Preferences', onPress: () => { } },
                { icon: Lock, label: 'Change Password', onPress: () => { } },
            ],
        },
        {
            title: 'Support',
            items: [
                { icon: Question, label: 'Help Centre', onPress: () => { } },
                { icon: WarningCircle, label: 'Report a Problem', onPress: () => { } },
                { icon: FileText, label: 'Terms of Use', onPress: () => { } },
                { icon: ShieldCheck, label: 'Privacy Policy', onPress: () => { } },
            ],
        },
    ];

    return (
        <SafeAreaView style={styles.container}>
            <ScrollView contentContainerStyle={styles.content}>
                <View style={styles.profileCard}>
                    <Avatar name={displayName} size={72} />
                    <View style={styles.profileInfo}>
                        <Text style={styles.profileName}>{displayName}</Text>
                        <View style={styles.metaRow}>
                            <MapPin size={14} color={colors.textSecondary} weight="regular" />
                            <Text style={styles.profileMeta}>{displayProvince}</Text>
                        </View>
                        <Text style={styles.profileMeta}>
                            Member since {formatDate(memberSince)}
                        </Text>
                    </View>
                </View>

                {menuItems.map((section) => (
                    <View key={section.title} style={styles.menuSection}>
                        <Text style={styles.menuSectionTitle}>{section.title}</Text>
                        <View style={styles.menuCard}>
                            {section.items.map((item, i) => {
                                const Icon = item.icon;
                                return (
                                    <TouchableOpacity
                                        key={item.label}
                                        style={[
                                            styles.menuItem,
                                            i < section.items.length - 1 && styles.menuItemBorder,
                                        ]}
                                        onPress={item.onPress}
                                        activeOpacity={0.6}
                                    >
                                        <View style={styles.menuItemLeft}>
                                            <Icon size={18} color={colors.textSecondary} weight="regular" />
                                            <Text style={styles.menuItemLabel}>{item.label}</Text>
                                        </View>
                                        <CaretRight size={14} color={colors.textTertiary} weight="bold" />
                                    </TouchableOpacity>
                                );
                            })}
                        </View>
                    </View>
                ))}

                <TouchableOpacity
                    style={styles.logoutButton}
                    onPress={async () => {
                        await signOut();
                        router.replace('/(tabs)');
                    }}
                >
                    <SignOut size={16} color={colors.danger} weight="bold" />
                    <Text style={styles.logoutText}>Log Out</Text>
                </TouchableOpacity>

                <Text style={styles.versionText}>Wreckd v1.0.0</Text>
            </ScrollView>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background },
    content: {
        padding: spacing.base,
        paddingBottom: spacing['4xl'],
    },
    loadingState: {
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
    },
    authPrompt: {
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        paddingHorizontal: spacing['2xl'],
        gap: spacing.base,
    },
    authTitle: {
        ...typography.heading,
        fontSize: fontSize['2xl'],
        color: colors.textPrimary,
        textAlign: 'center',
    },
    authSubtitle: {
        ...typography.body,
        fontSize: fontSize.base,
        color: colors.textSecondary,
        textAlign: 'center',
        lineHeight: 22,
        marginBottom: spacing.lg,
    },
    profileCard: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.lg,
        backgroundColor: colors.surface,
        padding: spacing.lg,
        borderRadius: borderRadius.md,
        marginBottom: spacing.lg,
        ...shadows.sm,
    },
    profileInfo: { flex: 1, gap: spacing.xs },
    profileName: {
        ...typography.heading,
        fontSize: fontSize.xl,
        color: colors.textPrimary,
    },
    metaRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.xs,
    },
    profileMeta: {
        ...typography.body,
        fontSize: fontSize.sm,
        color: colors.textSecondary,
    },
    menuSection: {
        marginBottom: spacing.lg,
    },
    menuSectionTitle: {
        ...typography.bodyMedium,
        fontSize: fontSize.xs,
        color: colors.textTertiary,
        textTransform: 'uppercase',
        letterSpacing: 1,
        marginBottom: spacing.sm,
        paddingLeft: spacing.xs,
    },
    menuCard: {
        backgroundColor: colors.surface,
        borderRadius: borderRadius.md,
        overflow: 'hidden',
        ...shadows.sm,
    },
    menuItem: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        padding: spacing.base,
    },
    menuItemLeft: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.sm,
    },
    menuItemBorder: {
        borderBottomWidth: 1,
        borderBottomColor: colors.borderLight,
    },
    menuItemLabel: {
        ...typography.body,
        fontSize: fontSize.base,
        color: colors.textPrimary,
    },
    logoutButton: {
        flexDirection: 'row',
        justifyContent: 'center',
        alignItems: 'center',
        gap: spacing.xs,
        padding: spacing.base,
        marginTop: spacing.sm,
    },
    logoutText: {
        ...typography.bodySemiBold,
        fontSize: fontSize.base,
        color: colors.danger,
    },
    versionText: {
        ...typography.body,
        fontSize: fontSize.xs,
        color: colors.textTertiary,
        textAlign: 'center',
        marginTop: spacing.lg,
    },
});
