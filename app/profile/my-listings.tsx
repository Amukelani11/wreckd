import React, { useEffect, useState } from 'react';
import {
    View,
    Text,
    FlatList,
    TouchableOpacity,
    Image,
    StyleSheet,
    SafeAreaView,
} from 'react-native';
import { router } from 'expo-router';
import { ArrowLeft, Eye, Heart, CarProfile, ClipboardText } from 'phosphor-react-native';
import { colors, typography, fontSize, spacing, borderRadius, shadows } from '../../src/theme';
import { supabase } from '../../src/lib/supabase';
import { useAuth } from '../../src/contexts/AuthContext';
import { Listing } from '../../src/types';
import Badge from '../../src/components/Badge';
import EmptyState from '../../src/components/EmptyState';

type Tab = 'active' | 'sold' | 'expired' | 'draft';

function formatPrice(price: number): string {
    return 'R ' + price.toLocaleString('en-ZA');
}

export default function MyListingsScreen() {
    const { user } = useAuth();
    const [tab, setTab] = useState<Tab>('active');
    const [listings, setListings] = useState<Listing[]>([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        if (user) fetchListings();
    }, [user, tab]);

    const fetchListings = async () => {
        setLoading(true);
        const { data } = await supabase
            .from('listings')
            .select(`*, photos:listing_photos(url, position)`)
            .eq('user_id', user!.id)
            .eq('status', tab)
            .order('created_at', { ascending: false });
        if (data) setListings(data as any);
        setLoading(false);
    };

    const handleAction = async (listingId: string, action: 'sold' | 'delete') => {
        if (action === 'sold') {
            await supabase.from('listings').update({ status: 'sold' }).eq('id', listingId);
        } else {
            await supabase.from('listings').delete().eq('id', listingId);
        }
        fetchListings();
    };

    const renderItem = ({ item }: { item: Listing }) => {
        const photo = item.photos?.sort((a: any, b: any) => a.position - b.position)?.[0]?.url;

        return (
            <View style={styles.card}>
                <TouchableOpacity
                    style={styles.cardContent}
                    onPress={() => router.push(`/profile/listing-management/${item.id}`)}
                    activeOpacity={0.7}
                >
                    {photo ? (
                        <Image source={{ uri: photo }} style={styles.thumb} resizeMode="cover" />
                    ) : (
                        <View style={[styles.thumb, styles.thumbPlaceholder]}>
                            <CarProfile size={22} color={colors.textTertiary} weight="duotone" />
                        </View>
                    )}
                    <View style={styles.cardInfo}>
                        <Text style={styles.cardTitle} numberOfLines={1}>
                            {item.year} {item.make} {item.model}
                        </Text>
                        <Text style={styles.cardPrice}>{formatPrice(item.price)}</Text>
                        <View style={styles.cardStats}>
                            <View style={styles.statItem}>
                                <Eye size={12} color={colors.textTertiary} weight="regular" />
                                <Text style={styles.statText}>{item.views_count}</Text>
                            </View>
                            <View style={styles.statItem}>
                                <Heart size={12} color={colors.textTertiary} weight="regular" />
                                <Text style={styles.statText}>{item.saves_count}</Text>
                            </View>
                        </View>
                    </View>
                    <Badge label={item.status} variant="status" />
                </TouchableOpacity>

                {tab === 'active' && (
                    <View style={styles.actions}>
                        <TouchableOpacity
                            style={styles.actionButton}
                            onPress={() => handleAction(item.id, 'sold')}
                        >
                            <Text style={styles.actionText}>Mark Sold</Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                            style={[styles.actionButton, styles.actionDanger]}
                            onPress={() => handleAction(item.id, 'delete')}
                        >
                            <Text style={[styles.actionText, styles.actionDangerText]}>Delete</Text>
                        </TouchableOpacity>
                    </View>
                )}
            </View>
        );
    };

    return (
        <SafeAreaView style={styles.container}>
            <View style={styles.header}>
                <TouchableOpacity style={styles.backButton} onPress={() => router.back()}>
                    <ArrowLeft size={16} color={colors.textSecondary} weight="bold" />
                    <Text style={styles.backText}>Back</Text>
                </TouchableOpacity>
                <Text style={styles.headerTitle}>My Listings</Text>
            </View>

            <View style={styles.tabs}>
                {(['active', 'sold', 'expired', 'draft'] as Tab[]).map((t) => (
                    <TouchableOpacity
                        key={t}
                        style={[styles.tab, tab === t && styles.tabActive]}
                        onPress={() => setTab(t)}
                    >
                        <Text style={[styles.tabText, tab === t && styles.tabTextActive]}>
                            {t.charAt(0).toUpperCase() + t.slice(1)}
                        </Text>
                    </TouchableOpacity>
                ))}
            </View>

            <FlatList
                data={listings}
                renderItem={renderItem}
                keyExtractor={(item) => item.id}
                contentContainerStyle={styles.listContent}
                ListEmptyComponent={
                    !loading ? (
                        <EmptyState
                            icon={<ClipboardText size={56} color={colors.primary} weight="duotone" />}
                            title={`No ${tab} listings`}
                            description="Your listings will appear here once you create them."
                        />
                    ) : null
                }
            />
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background },
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.md,
        padding: spacing.base,
        backgroundColor: colors.background,
    },
    backButton: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.xs,
    },
    backText: { ...typography.bodyMedium, fontSize: fontSize.base, color: colors.textSecondary },
    headerTitle: { ...typography.heading, fontSize: fontSize.xl, color: colors.textPrimary },
    tabs: {
        flexDirection: 'row',
        backgroundColor: colors.surface,
        paddingHorizontal: spacing.base,
    },
    tab: {
        flex: 1,
        paddingVertical: spacing.md,
        alignItems: 'center',
        borderBottomWidth: 2,
        borderBottomColor: 'transparent',
    },
    tabActive: { borderBottomColor: colors.primary },
    tabText: { ...typography.bodyMedium, fontSize: fontSize.sm, color: colors.textTertiary },
    tabTextActive: { color: colors.primary },
    listContent: { padding: spacing.base, paddingBottom: spacing['4xl'] },
    card: {
        backgroundColor: colors.surface,
        borderRadius: borderRadius.md,
        overflow: 'hidden',
        marginBottom: spacing.md,
        ...shadows.sm,
    },
    cardContent: {
        flexDirection: 'row',
        alignItems: 'center',
        padding: spacing.md,
        gap: spacing.md,
    },
    thumb: { width: 64, height: 64, borderRadius: borderRadius.base },
    thumbPlaceholder: {
        backgroundColor: colors.surfaceMuted,
        alignItems: 'center',
        justifyContent: 'center',
    },
    cardInfo: { flex: 1 },
    cardTitle: { ...typography.bodySemiBold, fontSize: fontSize.base, color: colors.textPrimary },
    cardPrice: { ...typography.heading, fontSize: fontSize.md, color: colors.primary },
    cardStats: { flexDirection: 'row', gap: spacing.md, marginTop: spacing.xs },
    statItem: { flexDirection: 'row', alignItems: 'center', gap: 4 },
    statText: { ...typography.body, fontSize: fontSize.xs, color: colors.textTertiary },
    actions: {
        flexDirection: 'row',
        borderTopWidth: 1,
        borderTopColor: colors.borderLight,
    },
    actionButton: {
        flex: 1,
        paddingVertical: spacing.md,
        alignItems: 'center',
        borderRightWidth: 1,
        borderRightColor: colors.borderLight,
    },
    actionDanger: { borderRightWidth: 0 },
    actionText: { ...typography.bodyMedium, fontSize: fontSize.sm, color: colors.primary },
    actionDangerText: { color: colors.danger },
});
