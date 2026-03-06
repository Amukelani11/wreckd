import React, { useState, useEffect, useCallback } from 'react';
import {
    View,
    Text,
    FlatList,
    TextInput,
    TouchableOpacity,
    StyleSheet,
    RefreshControl,
    SafeAreaView,
} from 'react-native';
import { router } from 'expo-router';
import { MagnifyingGlass, Bell, Warehouse, ClipboardText, CaretRight } from 'phosphor-react-native';
import { colors, typography, fontSize, spacing, borderRadius, shadows } from '../../src/theme';
import { DamageType, Listing } from '../../src/types';
import { supabase } from '../../src/lib/supabase';
import { MOCK_LISTINGS } from '../../src/data/mockListings';
import ListingCard from '../../src/components/ListingCard';
import FilterPills from '../../src/components/FilterPills';
import EmptyState from '../../src/components/EmptyState';
import { useAuth } from '../../src/contexts/AuthContext';

const PAGE_SIZE = 20;

type ActiveListingsSummary = {
    activeCount: number;
    weeklyViews: number;
};

export default function HomeScreen() {
    const { user } = useAuth();
    const [listings, setListings] = useState<Listing[]>([]);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [damageFilter, setDamageFilter] = useState<DamageType | 'all'>('all');
    const [searchQuery, setSearchQuery] = useState('');
    const [savedIds, setSavedIds] = useState<Set<string>>(new Set());
    const [page, setPage] = useState(0);
    const [hasMore, setHasMore] = useState(true);
    const [activeListingsSummary, setActiveListingsSummary] = useState<ActiveListingsSummary | null>(null);

    const fetchListings = useCallback(
        async (reset = false) => {
            const currentPage = reset ? 0 : page;
            const from = currentPage * PAGE_SIZE;
            const to = from + PAGE_SIZE - 1;

            let query = supabase
                .from('listings')
                .select(`
          *,
          photos:listing_photos(id, url, position)
        `)
                .eq('status', 'active')
                .order('created_at', { ascending: false })
                .range(from, to);

            if (damageFilter !== 'all') {
                query = query.eq('damage_type', damageFilter);
            }

            if (searchQuery.trim()) {
                query = query.or(
                    `make.ilike.%${searchQuery}%,model.ilike.%${searchQuery}%`
                );
            }

            const { data, error } = await query;

            if (!error && data && data.length > 0) {
                const mapped = data.map((item: any) => ({
                    ...item,
                    photos: item.photos?.sort((a: any, b: any) => a.position - b.position),
                }));

                if (reset) {
                    setListings(mapped);
                    setPage(1);
                } else {
                    setListings((prev) => [...prev, ...mapped]);
                    setPage(currentPage + 1);
                }
                setHasMore(data.length === PAGE_SIZE);
            } else {
                // Fall back to mock data for development preview
                let mocks = MOCK_LISTINGS;
                if (damageFilter !== 'all') {
                    mocks = mocks.filter((l) => l.damage_type === damageFilter);
                }
                if (searchQuery.trim()) {
                    const q = searchQuery.toLowerCase();
                    mocks = mocks.filter(
                        (l) => l.make.toLowerCase().includes(q) || l.model.toLowerCase().includes(q)
                    );
                }
                if (reset) setListings(mocks);
                setHasMore(false);
            }
        },
        [damageFilter, searchQuery, page]
    );

    const fetchSavedIds = useCallback(async () => {
        if (!user) return;
        const { data } = await supabase
            .from('saved_listings')
            .select('listing_id')
            .eq('user_id', user.id);
        if (data) {
            setSavedIds(new Set(data.map((s: any) => s.listing_id)));
        }
    }, [user]);

    const fetchActiveListingsSummary = useCallback(async () => {
        if (!user) {
            setActiveListingsSummary(null);
            return;
        }

        const { data } = await supabase
            .from('listings')
            .select('id, views_count')
            .eq('user_id', user.id)
            .eq('status', 'active');

        if (!data || data.length === 0) {
            setActiveListingsSummary(null);
            return;
        }

        const weeklyViews = data.reduce(
            (total: number, item: Pick<Listing, 'views_count'>) => total + (item.views_count || 0),
            0
        );

        setActiveListingsSummary({
            activeCount: data.length,
            weeklyViews,
        });
    }, [user]);

    useEffect(() => {
        setLoading(true);
        fetchListings(true).finally(() => setLoading(false));
    }, [damageFilter, searchQuery]);

    useEffect(() => {
        fetchSavedIds();
    }, [fetchSavedIds]);

    useEffect(() => {
        fetchActiveListingsSummary();
    }, [fetchActiveListingsSummary]);

    const handleRefresh = async () => {
        setRefreshing(true);
        await fetchListings(true);
        await fetchSavedIds();
        await fetchActiveListingsSummary();
        setRefreshing(false);
    };

    const handleLoadMore = () => {
        if (hasMore && !loading) {
            fetchListings(false);
        }
    };

    const handleSave = async (listingId: string) => {
        if (!user) {
            router.push('/(auth)/login');
            return;
        }

        if (savedIds.has(listingId)) {
            await supabase
                .from('saved_listings')
                .delete()
                .eq('user_id', user.id)
                .eq('listing_id', listingId);
            setSavedIds((prev) => {
                const next = new Set(prev);
                next.delete(listingId);
                return next;
            });
        } else {
            await supabase.from('saved_listings').insert({
                user_id: user.id,
                listing_id: listingId,
            });
            setSavedIds((prev) => new Set(prev).add(listingId));
        }
    };

    const renderItem = ({ item }: { item: Listing }) => (
        <ListingCard
            listing={item}
            onSave={handleSave}
            isSaved={savedIds.has(item.id)}
        />
    );

    return (
        <SafeAreaView style={styles.container}>
            <View style={styles.header}>
                <Text style={styles.logo}>WRECKD</Text>
                <View style={styles.headerControls}>
                    <View style={styles.searchBar}>
                        <MagnifyingGlass
                            size={16}
                            color={colors.textTertiary}
                            weight="bold"
                            style={styles.searchIcon}
                        />
                        <TextInput
                            style={styles.searchInput}
                            placeholder="Search make, model..."
                            placeholderTextColor={colors.textTertiary}
                            value={searchQuery}
                            onChangeText={setSearchQuery}
                        />
                    </View>
                    <TouchableOpacity style={styles.notifButton}>
                        <Bell size={20} color={colors.textSecondary} weight="regular" />
                    </TouchableOpacity>
                </View>
            </View>

            {activeListingsSummary ? (
                <TouchableOpacity
                    style={styles.activeListingsBanner}
                    activeOpacity={0.9}
                    onPress={() => router.push('/profile/my-listings')}
                >
                    <View style={styles.activeListingsIcon}>
                        <ClipboardText size={18} color={colors.primary} weight="duotone" />
                    </View>
                    <View style={styles.activeListingsCopy}>
                        <Text style={styles.activeListingsTitle}>
                            You have {activeListingsSummary.activeCount} active listing
                            {activeListingsSummary.activeCount === 1 ? '' : 's'}
                        </Text>
                        <Text style={styles.activeListingsSubtitle}>
                            {activeListingsSummary.weeklyViews} views this week
                        </Text>
                    </View>
                    <CaretRight size={16} color={colors.primary} weight="bold" />
                </TouchableOpacity>
            ) : null}

            <View style={styles.filterBar}>
                <FilterPills selected={damageFilter} onSelect={setDamageFilter} />
            </View>

            <FlatList
                data={listings}
                renderItem={renderItem}
                keyExtractor={(item) => item.id}
                numColumns={2}
                columnWrapperStyle={styles.row}
                contentContainerStyle={[
                    styles.listContent,
                    listings.length === 0 && styles.listEmptyContent,
                ]}
                refreshControl={
                    <RefreshControl
                        refreshing={refreshing}
                        onRefresh={handleRefresh}
                        tintColor={colors.primary}
                    />
                }
                onEndReached={handleLoadMore}
                onEndReachedThreshold={0.5}
                ListEmptyComponent={
                    !loading ? (
                        <EmptyState
                            icon={<Warehouse size={56} color={colors.primary} weight="duotone" />}
                            title="No cars found"
                            description="Try adjusting your filters or search to find more listings."
                        />
                    ) : null
                }
            />
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: colors.background,
    },
    header: {
        paddingHorizontal: spacing.base,
        paddingTop: spacing.sm,
        paddingBottom: spacing.md,
        gap: spacing.sm,
        backgroundColor: colors.background,
    },
    logo: {
        ...typography.heading,
        fontSize: 30,
        lineHeight: 30,
        color: colors.primary,
        letterSpacing: 2.4,
    },
    headerControls: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.md,
    },
    searchBar: {
        flex: 1,
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: colors.surfaceMuted,
        borderRadius: borderRadius.full,
        paddingHorizontal: spacing.md,
        height: 40,
    },
    searchIcon: { marginRight: spacing.sm },
    searchInput: {
        flex: 1,
        ...typography.body,
        fontSize: fontSize.sm,
        color: colors.textPrimary,
        padding: 0,
    },
    notifButton: {
        width: 44,
        height: 44,
        borderRadius: 22,
        backgroundColor: colors.surface,
        borderWidth: 1,
        borderColor: colors.borderLight,
        alignItems: 'center',
        justifyContent: 'center',
        ...shadows.sm,
    },
    filterBar: {
        backgroundColor: colors.background,
        paddingBottom: spacing.xs,
    },
    activeListingsBanner: {
        marginHorizontal: spacing.base,
        marginBottom: spacing.base,
        backgroundColor: colors.surface,
        borderRadius: borderRadius.base,
        borderLeftWidth: 4,
        borderLeftColor: colors.primary,
        padding: spacing.base,
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.md,
        ...shadows.sm,
    },
    activeListingsIcon: {
        width: 34,
        height: 34,
        borderRadius: borderRadius.full,
        backgroundColor: colors.primaryLight,
        alignItems: 'center',
        justifyContent: 'center',
    },
    activeListingsCopy: {
        flex: 1,
        gap: 2,
    },
    activeListingsTitle: {
        ...typography.bodySemiBold,
        fontSize: fontSize.base,
        color: colors.textPrimary,
    },
    activeListingsSubtitle: {
        ...typography.body,
        fontSize: fontSize.sm,
        color: colors.textSecondary,
    },
    row: {
        paddingHorizontal: spacing.base,
        justifyContent: 'space-between',
    },
    listContent: {
        paddingTop: spacing.base,
        paddingBottom: spacing['4xl'],
    },
    listEmptyContent: {
        flexGrow: 1,
    },
});
