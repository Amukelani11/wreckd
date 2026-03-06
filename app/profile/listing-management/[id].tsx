import React, { useEffect, useState } from 'react';
import {
    ActivityIndicator,
    Alert,
    Image,
    SafeAreaView,
    ScrollView,
    StyleSheet,
    Text,
    TouchableOpacity,
    View,
} from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import {
    ArrowLeft,
    ArrowSquareOut,
    CheckCircle,
    ClockCounterClockwise,
    Eye,
    Heart,
    PencilSimple,
    Trash,
} from 'phosphor-react-native';
import { supabase } from '../../../src/lib/supabase';
import { Listing } from '../../../src/types';
import { borderRadius, colors, fontSize, shadows, spacing, typography } from '../../../src/theme';
import Button from '../../../src/components/Button';

function formatPrice(price: number) {
    return `R ${price.toLocaleString('en-ZA')}`;
}

function getDaysListed(createdAt: string) {
    const created = new Date(createdAt);
    const today = new Date();
    const diffMs = today.getTime() - created.getTime();
    return Math.max(0, Math.floor(diffMs / (1000 * 60 * 60 * 24)));
}

export default function ListingManagementScreen() {
    const { id } = useLocalSearchParams<{ id: string }>();
    const [listing, setListing] = useState<Listing | null>(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        let isMounted = true;

        async function fetchListing() {
            setLoading(true);

            const { data } = await supabase
                .from('listings')
                .select('*, photos:listing_photos(url, position)')
                .eq('id', id)
                .single();

            if (!isMounted) return;

            if (data) {
                setListing({
                    ...data,
                    photos: data.photos?.sort((a: any, b: any) => a.position - b.position),
                } as Listing);
            }

            setLoading(false);
        }

        fetchListing();

        return () => {
            isMounted = false;
        };
    }, [id]);

    const handleMarkSold = async () => {
        if (!listing) return;

        await supabase.from('listings').update({ status: 'sold' }).eq('id', listing.id);
        setListing({ ...listing, status: 'sold' });
    };

    const handleDelete = async () => {
        if (!listing) return;

        Alert.alert('Delete listing', 'Are you sure you want to delete this listing?', [
            { text: 'Cancel', style: 'cancel' },
            {
                text: 'Delete',
                style: 'destructive',
                onPress: async () => {
                    await supabase.from('listings').delete().eq('id', listing.id);
                    router.back();
                },
            },
        ]);
    };

    if (loading) {
        return (
            <SafeAreaView style={styles.loadingContainer}>
                <ActivityIndicator size="large" color={colors.primary} />
            </SafeAreaView>
        );
    }

    if (!listing) {
        return (
            <SafeAreaView style={styles.loadingContainer}>
                <Text style={styles.emptyText}>Listing not found.</Text>
            </SafeAreaView>
        );
    }

    const photo = listing.photos?.[0]?.url;
    const daysListed = getDaysListed(listing.created_at);

    return (
        <SafeAreaView style={styles.container}>
            <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
                <View style={styles.header}>
                    <TouchableOpacity style={styles.backButton} onPress={() => router.back()}>
                        <ArrowLeft size={16} color={colors.textSecondary} weight="bold" />
                        <Text style={styles.backText}>Back</Text>
                    </TouchableOpacity>
                    <Text style={styles.headerTitle}>Listing Manager</Text>
                </View>

                <View style={styles.card}>
                    {photo ? (
                        <Image source={{ uri: photo }} style={styles.heroImage} resizeMode="cover" />
                    ) : (
                        <View style={[styles.heroImage, styles.heroPlaceholder]} />
                    )}
                    <View style={styles.heroBody}>
                        <View style={styles.heroTop}>
                            <Text style={styles.title}>
                                {listing.make} {listing.model} {listing.year}
                            </Text>
                            <View style={styles.statusBadge}>
                                <Text style={styles.statusText}>
                                    {listing.status.charAt(0).toUpperCase() + listing.status.slice(1)}
                                </Text>
                            </View>
                        </View>
                        <Text style={styles.price}>{formatPrice(listing.price)}</Text>
                    </View>
                </View>

                <View style={styles.analyticsCard}>
                    <Text style={styles.sectionTitle}>Analytics</Text>
                    <View style={styles.analyticsRow}>
                        <View style={styles.analyticsItem}>
                            <Eye size={16} color={colors.textSecondary} weight="regular" />
                            <Text style={styles.analyticsValue}>{listing.views_count}</Text>
                            <Text style={styles.analyticsLabel}>Views</Text>
                        </View>
                        <View style={styles.analyticsItem}>
                            <Heart size={16} color={colors.textSecondary} weight="regular" />
                            <Text style={styles.analyticsValue}>{listing.saves_count}</Text>
                            <Text style={styles.analyticsLabel}>Saves</Text>
                        </View>
                        <View style={styles.analyticsItem}>
                            <ClockCounterClockwise size={16} color={colors.textSecondary} weight="regular" />
                            <Text style={styles.analyticsValue}>{daysListed}</Text>
                            <Text style={styles.analyticsLabel}>Days Listed</Text>
                        </View>
                    </View>
                </View>

                <View style={styles.detailsCard}>
                    <Text style={styles.sectionTitle}>Manage</Text>
                    <View style={styles.detailRow}>
                        <Text style={styles.detailLabel}>Location</Text>
                        <Text style={styles.detailValue}>
                            {listing.city}, {listing.province}
                        </Text>
                    </View>
                    <View style={styles.detailRow}>
                        <Text style={styles.detailLabel}>Damage</Text>
                        <Text style={styles.detailValue}>{listing.damage_type}</Text>
                    </View>
                    <View style={styles.detailRow}>
                        <Text style={styles.detailLabel}>Contact</Text>
                        <Text style={styles.detailValue}>{listing.contact_preference}</Text>
                    </View>
                </View>

                <View style={styles.actionsCard}>
                    <Button
                        title="View Public Listing"
                        onPress={() => router.push(`/listing/${listing.id}`)}
                        size="lg"
                        fullWidth
                    />
                    <TouchableOpacity
                        style={styles.inlineAction}
                        onPress={() => Alert.alert('Edit Listing', 'Editing tools are coming to this screen next.')}
                    >
                        <PencilSimple size={16} color={colors.primary} weight="bold" />
                        <Text style={styles.inlineActionText}>Edit Listing</Text>
                    </TouchableOpacity>
                    {listing.status !== 'sold' ? (
                        <TouchableOpacity style={styles.inlineAction} onPress={handleMarkSold}>
                            <CheckCircle size={16} color={colors.primary} weight="bold" />
                            <Text style={styles.inlineActionText}>Mark as Sold</Text>
                        </TouchableOpacity>
                    ) : null}
                    <TouchableOpacity style={styles.inlineAction} onPress={handleDelete}>
                        <Trash size={16} color={colors.danger} weight="bold" />
                        <Text style={styles.inlineActionDanger}>Delete Listing</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                        style={styles.inlineAction}
                        onPress={() => router.push(`/listing/${listing.id}`)}
                    >
                        <ArrowSquareOut size={16} color={colors.textSecondary} weight="bold" />
                        <Text style={styles.inlineActionMuted}>Open Public View</Text>
                    </TouchableOpacity>
                </View>
            </ScrollView>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: colors.background,
    },
    loadingContainer: {
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: colors.background,
    },
    emptyText: {
        ...typography.bodySemiBold,
        fontSize: fontSize.base,
        color: colors.textPrimary,
    },
    content: {
        padding: spacing.base,
        paddingBottom: spacing['4xl'],
        gap: spacing.base,
    },
    header: {
        gap: spacing.sm,
    },
    backButton: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.xs,
    },
    backText: {
        ...typography.bodyMedium,
        fontSize: fontSize.sm,
        color: colors.textSecondary,
    },
    headerTitle: {
        ...typography.heading,
        fontSize: fontSize['2xl'],
        color: colors.textPrimary,
    },
    card: {
        backgroundColor: colors.surface,
        borderRadius: borderRadius.md,
        overflow: 'hidden',
        ...shadows.sm,
    },
    heroImage: {
        width: '100%',
        height: 220,
        backgroundColor: colors.surfaceMuted,
    },
    heroPlaceholder: {
        opacity: 0.6,
    },
    heroBody: {
        padding: spacing.base,
        gap: spacing.xs,
    },
    heroTop: {
        flexDirection: 'row',
        alignItems: 'flex-start',
        justifyContent: 'space-between',
        gap: spacing.md,
    },
    title: {
        ...typography.heading,
        fontSize: fontSize.xl,
        color: colors.textPrimary,
        flex: 1,
    },
    price: {
        ...typography.heading,
        fontSize: fontSize.lg,
        color: colors.primary,
    },
    statusBadge: {
        paddingHorizontal: spacing.sm,
        paddingVertical: 6,
        borderRadius: borderRadius.full,
        backgroundColor: colors.primaryLight,
    },
    statusText: {
        ...typography.bodySemiBold,
        fontSize: 10,
        color: colors.primary,
    },
    analyticsCard: {
        backgroundColor: colors.surface,
        borderRadius: borderRadius.md,
        padding: spacing.base,
        ...shadows.sm,
    },
    sectionTitle: {
        ...typography.heading,
        fontSize: fontSize.lg,
        color: colors.textPrimary,
        marginBottom: spacing.md,
    },
    analyticsRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        gap: spacing.md,
    },
    analyticsItem: {
        flex: 1,
        alignItems: 'center',
        gap: spacing.xs,
    },
    analyticsValue: {
        ...typography.heading,
        fontSize: fontSize.lg,
        color: colors.textPrimary,
    },
    analyticsLabel: {
        ...typography.body,
        fontSize: fontSize.xs,
        color: colors.textSecondary,
    },
    detailsCard: {
        backgroundColor: colors.surface,
        borderRadius: borderRadius.md,
        padding: spacing.base,
        ...shadows.sm,
    },
    detailRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        gap: spacing.md,
        paddingVertical: spacing.sm,
    },
    detailLabel: {
        ...typography.body,
        fontSize: fontSize.sm,
        color: colors.textSecondary,
    },
    detailValue: {
        ...typography.bodySemiBold,
        fontSize: fontSize.sm,
        color: colors.textPrimary,
        textAlign: 'right',
        flex: 1,
    },
    actionsCard: {
        backgroundColor: colors.surface,
        borderRadius: borderRadius.md,
        padding: spacing.base,
        gap: spacing.md,
        ...shadows.sm,
    },
    inlineAction: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.sm,
    },
    inlineActionText: {
        ...typography.bodySemiBold,
        fontSize: fontSize.sm,
        color: colors.primary,
    },
    inlineActionDanger: {
        ...typography.bodySemiBold,
        fontSize: fontSize.sm,
        color: colors.danger,
    },
    inlineActionMuted: {
        ...typography.bodySemiBold,
        fontSize: fontSize.sm,
        color: colors.textSecondary,
    },
});
