import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
    View,
    Text,
    FlatList,
    ScrollView,
    TouchableOpacity,
    Image,
    TextInput,
    StyleSheet,
    SafeAreaView,
    Dimensions,
    Modal,
} from 'react-native';
import { router } from 'expo-router';
import {
    Hammer,
    Buildings,
    MapPin,
    ArrowUpRight,
    CarProfile,
    BookmarkSimple,
    MagnifyingGlass,
    X,
    SortAscending,
    Key,
    Engine,
    Eye as EyeIcon,
    Check,
    Garage,
    Lightning,
} from 'phosphor-react-native';
import { colors, typography, fontSize, spacing, borderRadius, shadows } from '../../src/theme';
import { supabase } from '../../src/lib/supabase';
import { AuctionLot, SA_PROVINCES } from '../../src/types';
import { MOCK_AUCTION_LOTS, AUCTION_HOUSES } from '../../src/data/mockAuctionLots';
import EmptyState from '../../src/components/EmptyState';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const WATCHED_CARD_WIDTH = 160;

type SortOption = 'soonest' | 'newest' | 'most_watched';

export default function AuctionsScreen() {
    const [lots, setLots] = useState<AuctionLot[]>([]);
    const [loading, setLoading] = useState(true);
    const [provinceFilter, setProvinceFilter] = useState<string | null>(null);
    const [auctionHouseFilter, setAuctionHouseFilter] = useState<string | null>(null);
    const [watchedLotIds, setWatchedLotIds] = useState<string[]>([]);
    const [searchQuery, setSearchQuery] = useState('');
    const [sortBy, setSortBy] = useState<SortOption>('soonest');
    const [showSortSheet, setShowSortSheet] = useState(false);

    useEffect(() => {
        fetchLots();
    }, []);

    const fetchLots = async () => {
        const { data } = await supabase
            .from('auction_lots')
            .select('*')
            .eq('is_active', true)
            .order('auction_date', { ascending: true });

        const nextLots = data && data.length > 0 ? (data as AuctionLot[]) : MOCK_AUCTION_LOTS;

        setLots(nextLots);
        setWatchedLotIds(nextLots.filter((lot) => lot.is_watched).map((lot) => lot.id));
        setLoading(false);
    };

    // --- Filtering & sorting ---
    const filteredLots = useMemo(() => {
        let result = [...lots];

        if (provinceFilter) {
            result = result.filter((l) => l.province === provinceFilter);
        }

        if (auctionHouseFilter) {
            result = result.filter((l) => l.auction_house_name === auctionHouseFilter);
        }

        if (searchQuery.trim()) {
            const q = searchQuery.toLowerCase();
            result = result.filter(
                (l) =>
                    l.make?.toLowerCase().includes(q) ||
                    l.model?.toLowerCase().includes(q) ||
                    l.auction_house_name?.toLowerCase().includes(q) ||
                    l.province?.toLowerCase().includes(q)
            );
        }

        // Sort
        result.sort((a, b) => {
            if (sortBy === 'soonest') {
                return (a.auction_date || '').localeCompare(b.auction_date || '');
            }
            if (sortBy === 'newest') {
                return (b.scraped_at || '').localeCompare(a.scraped_at || '');
            }
            return Number(watchedLotIds.includes(b.id)) - Number(watchedLotIds.includes(a.id));
        });

        return result;
    }, [lots, provinceFilter, auctionHouseFilter, searchQuery, sortBy, watchedLotIds]);

    // --- Watched lots ---
    const watchedLots = useMemo(
        () => lots.filter((l) => watchedLotIds.includes(l.id)),
        [lots, watchedLotIds]
    );

    const watchedClosingSoon = useMemo(() => {
        const now = new Date();
        const weekFromNow = new Date();
        weekFromNow.setDate(now.getDate() + 7);
        return watchedLots.filter((l) => {
            if (!l.auction_date) return false;
            const d = new Date(l.auction_date);
            return d <= weekFromNow;
        }).length;
    }, [watchedLots]);

    const toggleWatch = useCallback((lotId: string) => {
        setWatchedLotIds((prev) =>
            prev.includes(lotId) ? prev.filter((id) => id !== lotId) : [...prev, lotId]
        );
    }, []);

    // --- Auction date badge logic ---
    const getAuctionBadge = (dateStr: string | null) => {
        if (!dateStr) return { label: 'TBC', urgency: 'none' as const };

        const auctionDate = new Date(dateStr);
        const today = new Date();
        const startOfToday = new Date(today.getFullYear(), today.getMonth(), today.getDate());
        const startOfAuctionDay = new Date(
            auctionDate.getFullYear(),
            auctionDate.getMonth(),
            auctionDate.getDate()
        );
        const daysUntil = Math.round(
            (startOfAuctionDay.getTime() - startOfToday.getTime()) / (1000 * 60 * 60 * 24)
        );

        if (daysUntil <= 0) return { label: 'Today', urgency: 'critical' as const };
        if (daysUntil === 1) return { label: 'Tomorrow', urgency: 'high' as const };
        if (daysUntil <= 7)
            return { label: `${daysUntil} days away`, urgency: 'medium' as const };

        return {
            label: auctionDate.toLocaleDateString('en-ZA', {
                weekday: 'short',
                day: 'numeric',
                month: 'short',
            }),
            urgency: 'none' as const,
        };
    };

    const getBadgeColors = (urgency: string) => {
        switch (urgency) {
            case 'critical':
                return { bg: '#D94800', text: '#FFFFFF' };
            case 'high':
                return { bg: '#E55F00', text: '#FFFFFF' };
            case 'medium':
                return { bg: '#FF7A1A', text: '#FFFFFF' };
            default:
                return { bg: colors.primary, text: '#FFFFFF' };
        }
    };

    // --- Render watched lot card (horizontal scroll) ---
    const renderWatchedCard = ({ item }: { item: AuctionLot }) => {
        const badge = getAuctionBadge(item.auction_date);
        const badgeColors = getBadgeColors(badge.urgency);
        const photo = item.photo_urls?.[0];

        return (
            <TouchableOpacity
                style={styles.watchedCard}
                activeOpacity={0.85}
                onPress={() => router.push(`/auction/${item.id}`)}
            >
                <View style={styles.watchedImageWrap}>
                    {photo ? (
                        <Image source={{ uri: photo }} style={styles.watchedImage} resizeMode="cover" />
                    ) : (
                        <View style={[styles.watchedImage, styles.noPhotoBg]}>
                            <CarProfile size={20} color={colors.textTertiary} weight="duotone" />
                        </View>
                    )}
                    <View style={[styles.watchedBadge, { backgroundColor: badgeColors.bg }]}>
                        <Text style={[styles.watchedBadgeText, { color: badgeColors.text }]}>
                            {badge.label}
                        </Text>
                    </View>
                </View>
                <Text style={styles.watchedTitle} numberOfLines={1}>
                    {item.make} {item.model}
                </Text>
            </TouchableOpacity>
        );
    };

    // --- Render lot card ---
    const renderLot = ({ item }: { item: AuctionLot }) => {
        const badge = getAuctionBadge(item.auction_date);
        const badgeColors = getBadgeColors(badge.urgency);
        const isWatched = watchedLotIds.includes(item.id);
        const photo = item.photo_urls?.[0];

        return (
            <TouchableOpacity 
                style={styles.card}
                activeOpacity={0.9}
                onPress={() => router.push(`/auction/${item.id}`)}
            >
                {/* Photo section */}
                <View style={styles.cardImageContainer}>
                    {photo ? (
                        <Image source={{ uri: photo }} style={styles.cardImage} resizeMode="cover" />
                    ) : (
                        <View style={[styles.cardImage, styles.noPhotoBg]}>
                            <Image
                                source={require('../../assets/WRECKEDsvglogowhite.png')}
                                style={styles.noPhotoLogo}
                                resizeMode="contain"
                            />
                            <Text style={styles.noPhotoText}>Photos not yet available</Text>
                        </View>
                    )}

                    {/* Date badge top-left */}
                    <View style={[styles.dateBadge, { backgroundColor: badgeColors.bg }]}>
                        <Text style={[styles.dateBadgeText, { color: badgeColors.text }]}>
                            {badge.label}
                        </Text>
                    </View>

                    {/* Watch/bookmark top-right */}
                    <TouchableOpacity
                        style={[styles.watchButton, isWatched && styles.watchButtonActive]}
                        onPress={() => toggleWatch(item.id)}
                        accessibilityRole="button"
                        accessibilityLabel={isWatched ? 'Remove from watchlist' : 'Add to watchlist'}
                    >
                        <BookmarkSimple
                            size={18}
                            color={isWatched ? colors.textInverse : colors.textPrimary}
                            weight={isWatched ? 'fill' : 'regular'}
                        />
                    </TouchableOpacity>
                </View>

                {/* Details below photo */}
                <View style={styles.cardDetails}>
                    <Text style={styles.cardTitle} numberOfLines={1}>
                        {item.year ? `${item.year} ` : ''}
                        {item.make} {item.model}
                    </Text>

                    <View style={styles.cardMeta}>
                        <View style={styles.metaItem}>
                            <Buildings size={12} color={colors.textTertiary} weight="regular" />
                            <Text style={styles.metaText}>{item.auction_house_name}</Text>
                        </View>
                        {item.province && (
                            <View style={styles.metaItem}>
                                <MapPin size={12} color={colors.textTertiary} weight="regular" />
                                <Text style={styles.metaText}>{item.province}</Text>
                            </View>
                        )}
                    </View>

                    {/* Vehicle indicator badges */}
                    <View style={styles.indicatorRow}>
                        {item.vehicle_code && (
                            <View style={styles.indicatorBadge}>
                                <Text style={styles.indicatorText}>{item.vehicle_code}</Text>
                            </View>
                        )}
                        {item.has_keys === 'Yes' && (
                            <View style={styles.indicatorBadge}>
                                <Key size={10} color={colors.textSecondary} weight="bold" />
                                <Text style={styles.indicatorText}>Keys</Text>
                            </View>
                        )}
                        {item.starts === 'Yes' && (
                            <View style={styles.indicatorBadge}>
                                <Lightning size={10} color={colors.textSecondary} weight="bold" />
                                <Text style={styles.indicatorText}>Starts</Text>
                            </View>
                        )}
                    </View>

                    {/* CTA */}
                    <TouchableOpacity
                        style={styles.viewButton}
                        onPress={() => router.push(`/auction/${item.id}`)}
                        activeOpacity={0.85}
                    >
                        <Text style={styles.viewButtonText}>View lot details</Text>
                        <ArrowUpRight size={14} color={colors.textInverse} weight="bold" />
                    </TouchableOpacity>
                </View>
            </TouchableOpacity>
        );
    };

    // --- Sort options ---
    const SORT_OPTIONS: { key: SortOption; label: string }[] = [
        { key: 'soonest', label: 'Soonest auction' },
        { key: 'newest', label: 'Newly added' },
        { key: 'most_watched', label: 'Most watched' },
    ];

    // --- Header component (above FlatList) ---
    const ListHeader = () => (
        <View>
            {/* Search bar */}
            <View style={styles.searchBar}>
                <MagnifyingGlass size={16} color={colors.textTertiary} weight="bold" />
                <TextInput
                    style={styles.searchInput}
                    placeholder="Search make, model, province..."
                    placeholderTextColor={colors.textTertiary}
                    value={searchQuery}
                    onChangeText={setSearchQuery}
                />
                {searchQuery.length > 0 && (
                    <TouchableOpacity onPress={() => setSearchQuery('')} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                        <X size={16} color={colors.textTertiary} weight="bold" />
                    </TouchableOpacity>
                )}
            </View>

            {/* Watched lots row */}
            {watchedLots.length > 0 && (
                <View style={styles.watchedSection}>
                    <Text style={styles.watchedLabel}>
                        Your watched lots{' '}
                        <Text style={styles.watchedCount}>
                            {watchedLots.length} lot{watchedLots.length !== 1 ? 's' : ''}
                            {watchedClosingSoon > 0
                                ? ` · ${watchedClosingSoon} closing this week`
                                : ''}
                        </Text>
                    </Text>
                    <FlatList
                        data={watchedLots}
                        renderItem={renderWatchedCard}
                        keyExtractor={(item) => `watched-${item.id}`}
                        horizontal
                        showsHorizontalScrollIndicator={false}
                        contentContainerStyle={styles.watchedList}
                    />
                </View>
            )}

            {/* Sort + province filter bar */}
            <View style={styles.sortFilterBar}>
                <TouchableOpacity
                    style={styles.sortButton}
                    onPress={() => setShowSortSheet(true)}
                >
                    <SortAscending size={16} color={colors.textSecondary} weight="bold" />
                    <Text style={styles.sortButtonText}>Sort</Text>
                </TouchableOpacity>
            </View>

            {/* Province pills */}
            <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.filterContainer}
            >
                {[null, ...SA_PROVINCES].map((item) => (
                    <TouchableOpacity
                        key={item || 'all'}
                        style={[
                            styles.filterPill,
                            provinceFilter === item && styles.filterPillActive,
                        ]}
                        onPress={() => setProvinceFilter(item)}
                    >
                        <Text
                            style={[
                                styles.filterPillText,
                                provinceFilter === item && styles.filterPillTextActive,
                            ]}
                            numberOfLines={1}
                        >
                            {item || 'All'}
                        </Text>
                    </TouchableOpacity>
                ))}
            </ScrollView>

            {/* Auction house filter */}
            <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.auctionHouseFilter}
            >
                <TouchableOpacity
                    style={[
                        styles.auctionHouseChip,
                        !auctionHouseFilter && styles.auctionHouseChipActive,
                    ]}
                    onPress={() => setAuctionHouseFilter(null)}
                >
                    <Text
                        style={[
                            styles.auctionHouseChipText,
                            !auctionHouseFilter && styles.auctionHouseChipTextActive,
                        ]}
                    >
                        All
                    </Text>
                </TouchableOpacity>
                {AUCTION_HOUSES.map((house) => (
                    <TouchableOpacity
                        key={house}
                        style={[
                            styles.auctionHouseChip,
                            auctionHouseFilter === house && styles.auctionHouseChipActive,
                        ]}
                        onPress={() => setAuctionHouseFilter(house)}
                    >
                        <Buildings
                            size={12}
                            color={auctionHouseFilter === house ? colors.textInverse : colors.textTertiary}
                            weight="regular"
                        />
                        <Text
                            style={[
                                styles.auctionHouseChipText,
                                auctionHouseFilter === house && styles.auctionHouseChipTextActive,
                            ]}
                            numberOfLines={1}
                        >
                            {house}
                        </Text>
                    </TouchableOpacity>
                ))}
            </ScrollView>
        </View>
    );

    return (
        <SafeAreaView style={styles.container}>
            {/* Header */}
            <View style={styles.header}>
                <Text style={styles.headerTitle}>SA Salvage Auctions</Text>
                <Text style={styles.headerSubtitle}>
                    Upcoming lots from across South Africa
                </Text>
            </View>

            {/* Main lot feed */}
            <FlatList
                data={filteredLots}
                renderItem={renderLot}
                keyExtractor={(item) => item.id}
                ListHeaderComponent={ListHeader}
                contentContainerStyle={styles.listContent}
                ListEmptyComponent={
                    !loading ? (
                        <EmptyState
                            icon={<Garage size={56} color={colors.primary} weight="duotone" />}
                            title="No lots found"
                            description="Try adjusting your search or filters."
                        />
                    ) : null
                }
            />

            {/* Sort bottom sheet modal */}
            <Modal
                visible={showSortSheet}
                animationType="slide"
                transparent
                onRequestClose={() => setShowSortSheet(false)}
            >
                <TouchableOpacity
                    style={styles.sheetOverlay}
                    activeOpacity={1}
                    onPress={() => setShowSortSheet(false)}
                >
                    <View style={styles.sheetContainer}>
                        <View style={styles.sheetHandle} />
                        <Text style={styles.sheetTitle}>Sort by</Text>
                        {SORT_OPTIONS.map((opt) => (
                            <TouchableOpacity
                                key={opt.key}
                                style={styles.sheetOption}
                                onPress={() => {
                                    setSortBy(opt.key);
                                    setShowSortSheet(false);
                                }}
                            >
                                <Text
                                    style={[
                                        styles.sheetOptionText,
                                        sortBy === opt.key && styles.sheetOptionTextActive,
                                    ]}
                                >
                                    {opt.label}
                                </Text>
                                {sortBy === opt.key && (
                                    <Check size={18} color={colors.primary} weight="bold" />
                                )}
                            </TouchableOpacity>
                        ))}
                    </View>
                </TouchableOpacity>
            </Modal>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: colors.background,
    },

    // --- Header ---
    header: {
        paddingHorizontal: spacing.lg,
        paddingTop: spacing.lg,
        paddingBottom: spacing.sm,
        backgroundColor: colors.background,
    },
    headerTitle: {
        ...typography.heading,
        fontSize: fontSize['2xl'],
        color: colors.textPrimary,
        marginBottom: spacing.xs,
    },
    headerSubtitle: {
        ...typography.body,
        fontSize: fontSize.sm,
        color: colors.textSecondary,
        lineHeight: 20,
    },

    // --- Search ---
    searchBar: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: colors.surface,
        borderRadius: borderRadius.full,
        marginHorizontal: spacing.lg,
        marginTop: spacing.md,
        marginBottom: spacing.sm,
        paddingHorizontal: spacing.base,
        height: 44,
        borderWidth: 1.5,
        borderColor: colors.border,
        gap: spacing.sm,
    },
    searchInput: {
        flex: 1,
        ...typography.body,
        fontSize: fontSize.sm,
        color: colors.textPrimary,
        padding: 0,
    },

    // --- Watched lots ---
    watchedSection: {
        marginTop: spacing.md,
        marginBottom: spacing.sm,
    },
    watchedLabel: {
        ...typography.bodySemiBold,
        fontSize: fontSize.sm,
        color: colors.textPrimary,
        paddingHorizontal: spacing.lg,
        marginBottom: spacing.md,
    },
    watchedCount: {
        ...typography.body,
        fontSize: fontSize.sm,
        color: colors.textSecondary,
    },
    watchedList: {
        paddingLeft: spacing.lg,
        paddingRight: spacing.md,
        gap: spacing.md,
    },
    watchedCard: {
        width: WATCHED_CARD_WIDTH,
        backgroundColor: colors.surface,
        borderRadius: borderRadius.md,
        overflow: 'hidden',
        ...shadows.sm,
    },
    watchedImageWrap: {
        width: '100%',
        height: 90,
        position: 'relative',
    },
    watchedImage: {
        width: '100%',
        height: '100%',
    },
    watchedBadge: {
        position: 'absolute',
        bottom: spacing.xs,
        left: spacing.xs,
        paddingHorizontal: spacing.sm,
        paddingVertical: 2,
        borderRadius: borderRadius.full,
    },
    watchedBadgeText: {
        ...typography.bodySemiBold,
        fontSize: 9,
    },
    watchedTitle: {
        ...typography.bodySemiBold,
        fontSize: fontSize.xs,
        color: colors.textPrimary,
        padding: spacing.sm,
    },

    // --- Sort + filter bar ---
    sortFilterBar: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'flex-end',
        paddingHorizontal: spacing.lg,
        paddingTop: spacing.md,
    },
    sortButton: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.xs,
        paddingVertical: spacing.xs,
        paddingHorizontal: spacing.md,
        borderRadius: borderRadius.full,
        backgroundColor: colors.surface,
        borderWidth: 1.5,
        borderColor: colors.border,
    },
    sortButtonText: {
        ...typography.bodyMedium,
        fontSize: fontSize.xs,
        color: colors.textSecondary,
    },

    // --- Province filter pills ---
    filterContainer: {
        paddingLeft: spacing.lg,
        paddingRight: spacing.md,
        paddingVertical: spacing.md,
        gap: spacing.sm,
    },
    filterPill: {
        paddingHorizontal: spacing.base,
        paddingVertical: spacing.sm,
        borderRadius: borderRadius.full,
        backgroundColor: colors.surface,
        borderWidth: 1.5,
        borderColor: colors.border,
    },
    filterPillActive: {
        backgroundColor: colors.primary,
        borderColor: colors.primary,
    },
    filterPillText: {
        ...typography.bodyMedium,
        fontSize: fontSize.xs,
        color: colors.textSecondary,
    },
    filterPillTextActive: {
        color: colors.textInverse,
    },

    // --- Auction house filter ---
    auctionHouseFilter: {
        paddingLeft: spacing.lg,
        paddingRight: spacing.md,
        paddingBottom: spacing.md,
        gap: spacing.sm,
    },
    auctionHouseChip: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
        paddingHorizontal: spacing.md,
        paddingVertical: spacing.sm,
        borderRadius: borderRadius.full,
        backgroundColor: colors.surface,
        borderWidth: 1.5,
        borderColor: colors.border,
    },
    auctionHouseChipActive: {
        backgroundColor: colors.primary,
        borderColor: colors.primary,
    },
    auctionHouseChipText: {
        ...typography.bodyMedium,
        fontSize: fontSize.xs,
        color: colors.textSecondary,
    },
    auctionHouseChipTextActive: {
        color: colors.textInverse,
    },

    // --- Lot card ---
    listContent: {
        paddingBottom: spacing['4xl'],
    },
    card: {
        backgroundColor: colors.surface,
        borderRadius: borderRadius.md,
        overflow: 'hidden',
        marginHorizontal: spacing.lg,
        marginBottom: spacing.base,
        ...shadows.base,
    },
    cardImageContainer: {
        position: 'relative',
        width: '100%',
        aspectRatio: 16 / 9,
    },
    cardImage: {
        width: '100%',
        height: '100%',
    },
    noPhotoBg: {
        backgroundColor: colors.surfaceMuted,
        alignItems: 'center',
        justifyContent: 'center',
    },
    noPhotoLogo: {
        width: 80,
        height: 30,
        opacity: 0.15,
        marginBottom: spacing.sm,
    },
    noPhotoText: {
        ...typography.body,
        fontSize: fontSize.xs,
        color: colors.textTertiary,
    },
    dateBadge: {
        position: 'absolute',
        top: spacing.md,
        left: spacing.md,
        paddingHorizontal: spacing.md,
        paddingVertical: spacing.xs,
        borderRadius: borderRadius.full,
    },
    dateBadgeText: {
        ...typography.bodySemiBold,
        fontSize: fontSize.xs,
    },
    watchButton: {
        position: 'absolute',
        top: spacing.md,
        right: spacing.md,
        width: 36,
        height: 36,
        borderRadius: borderRadius.full,
        backgroundColor: 'rgba(255, 255, 255, 0.92)',
        alignItems: 'center',
        justifyContent: 'center',
        ...shadows.sm,
    },
    watchButtonActive: {
        backgroundColor: colors.primary,
    },
    cardDetails: {
        padding: spacing.base,
        gap: spacing.sm,
    },
    cardTitle: {
        ...typography.heading,
        fontSize: fontSize.md,
        color: colors.textPrimary,
    },
    cardMeta: {
        flexDirection: 'row',
        gap: spacing.lg,
    },
    metaItem: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
    },
    metaText: {
        ...typography.body,
        fontSize: fontSize.xs,
        color: colors.textTertiary,
    },
    indicatorRow: {
        flexDirection: 'row',
        gap: spacing.sm,
        flexWrap: 'wrap',
    },
    indicatorBadge: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 3,
        paddingHorizontal: spacing.sm,
        paddingVertical: 3,
        borderRadius: borderRadius.full,
        backgroundColor: colors.surfaceMuted,
        borderWidth: 1,
        borderColor: colors.border,
    },
    indicatorText: {
        ...typography.bodyMedium,
        fontSize: 10,
        color: colors.textSecondary,
    },
    viewButton: {
        marginTop: spacing.xs,
        paddingVertical: spacing.md,
        borderRadius: borderRadius.base,
        backgroundColor: colors.primary,
        alignItems: 'center',
        justifyContent: 'center',
        flexDirection: 'row',
        gap: spacing.xs,
    },
    viewButtonText: {
        ...typography.bodySemiBold,
        fontSize: fontSize.sm,
        color: colors.textInverse,
    },

    // --- Sort bottom sheet ---
    sheetOverlay: {
        flex: 1,
        backgroundColor: colors.overlay,
        justifyContent: 'flex-end',
    },
    sheetContainer: {
        backgroundColor: colors.surface,
        borderTopLeftRadius: borderRadius.xl,
        borderTopRightRadius: borderRadius.xl,
        paddingHorizontal: spacing.xl,
        paddingBottom: spacing['3xl'],
        paddingTop: spacing.md,
    },
    sheetHandle: {
        width: 40,
        height: 4,
        borderRadius: 2,
        backgroundColor: colors.border,
        alignSelf: 'center',
        marginBottom: spacing.lg,
    },
    sheetTitle: {
        ...typography.heading,
        fontSize: fontSize.lg,
        color: colors.textPrimary,
        marginBottom: spacing.lg,
    },
    sheetOption: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingVertical: spacing.base,
        borderBottomWidth: 1,
        borderBottomColor: colors.borderLight,
    },
    sheetOptionText: {
        ...typography.body,
        fontSize: fontSize.base,
        color: colors.textPrimary,
    },
    sheetOptionTextActive: {
        ...typography.bodySemiBold,
        color: colors.primary,
    },
});
