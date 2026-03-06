import React, { useEffect, useState } from 'react';
import {
    View,
    Text,
    ScrollView,
    Image,
    TouchableOpacity,
    StyleSheet,
    Dimensions,
    Linking,
    SafeAreaView,
    FlatList,
    ActivityIndicator,
    Alert,
} from 'react-native';
import Constants from 'expo-constants';
import { useLocalSearchParams, router } from 'expo-router';
import {
    ArrowLeft,
    Heart,
    MapPin,
    Eye,
    Calendar,
    CarProfile,
} from 'phosphor-react-native';
import { colors, typography, fontSize, spacing, borderRadius, shadows } from '../../src/theme';
import { supabase } from '../../src/lib/supabase';
import { useAuth } from '../../src/contexts/AuthContext';
import { Listing } from '../../src/types';
import { MOCK_LISTINGS } from '../../src/data/mockListings';
import Badge from '../../src/components/Badge';
import Button from '../../src/components/Button';
import Avatar from '../../src/components/Avatar';
import FullscreenGallery from '../../src/components/FullscreenGallery';

const { width } = Dimensions.get('window');
const HERO_HEIGHT = width * 0.82;
const STICKY_HEADER_OFFSET = HERO_HEIGHT - 72;

function formatPrice(price: number): string {
    return 'R ' + price.toLocaleString('en-ZA');
}

function formatDate(dateStr: string): string {
    return new Date(dateStr).toLocaleDateString('en-ZA', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
    });
}

function formatDriveType(driveType: Listing['drive_type'] | undefined): string {
    if (!driveType) return '-';
    if (driveType === '4wd') return '4WD';
    if (driveType === 'awd') return 'AWD';
    if (driveType === 'fwd') return 'FWD';
    if (driveType === 'rwd') return 'RWD';
    return driveType.toUpperCase();
}

export default function ListingDetailScreen() {
    const { id } = useLocalSearchParams<{ id: string }>();
    const { user } = useAuth();
    const [listing, setListing] = useState<Listing | null>(null);
    const [otherListings, setOtherListings] = useState<Listing[]>([]);
    const [loading, setLoading] = useState(true);
    const [currentPhoto, setCurrentPhoto] = useState(0);
    const [isSaved, setIsSaved] = useState(false);
    const [showStickyHeader, setShowStickyHeader] = useState(false);
    const [galleryVisible, setGalleryVisible] = useState(false);
    const [galleryIndex, setGalleryIndex] = useState(0);

    useEffect(() => {
        fetchListing();
        checkSaved();
        incrementViews();
    }, [id]);

    useEffect(() => {
        if (listing) {
            fetchOtherListings(listing);
        }
    }, [listing?.id]);

    const fetchListing = async () => {
        // Check mock data first
        if (id?.startsWith('mock-')) {
            const mock = MOCK_LISTINGS.find((l) => l.id === id);
            if (mock) setListing(mock);
            setLoading(false);
            return;
        }

        const { data } = await supabase
            .from('listings')
            .select(`
        *,
        photos:listing_photos(id, url, position),
        profile:profiles(id, full_name, avatar_url, created_at)
      `)
            .eq('id', id)
            .single();

        if (data) {
            setListing({
                ...data,
                photos: data.photos?.sort((a: any, b: any) => a.position - b.position),
            } as Listing);
        }
        setLoading(false);
    };

    const fetchOtherListings = async (currentListing: Listing) => {
        if (currentListing.id.startsWith('mock-')) {
            const mockMatches = MOCK_LISTINGS.filter(
                (item) =>
                    item.user_id === currentListing.user_id &&
                    item.id !== currentListing.id
            ).slice(0, 6);
            setOtherListings(mockMatches);
            return;
        }

        const { data } = await supabase
            .from('listings')
            .select(`
        *,
        photos:listing_photos(id, url, position)
      `)
            .eq('user_id', currentListing.user_id)
            .eq('status', 'active')
            .neq('id', currentListing.id)
            .order('created_at', { ascending: false })
            .limit(6);

        if (data) {
            setOtherListings(
                data.map((item: any) => ({
                    ...item,
                    photos: item.photos?.sort((a: any, b: any) => a.position - b.position),
                }))
            );
        } else {
            setOtherListings([]);
        }
    };

    const checkSaved = async () => {
        if (!user || id?.startsWith('mock-')) return;
        const { data } = await supabase
            .from('saved_listings')
            .select('id')
            .eq('user_id', user.id)
            .eq('listing_id', id)
            .single();
        setIsSaved(!!data);
    };

    const incrementViews = async () => {
        if (id?.startsWith('mock-')) return;
        await supabase.rpc('increment_views', { listing_id: id });
    };

    const handleSave = async () => {
        if (!user) {
            router.push('/(auth)/login');
            return;
        }

        if (isSaved) {
            await supabase
                .from('saved_listings')
                .delete()
                .eq('user_id', user.id)
                .eq('listing_id', id);
            setIsSaved(false);
        } else {
            await supabase.from('saved_listings').insert({
                user_id: user.id,
                listing_id: id,
            });
            setIsSaved(true);
        }
    };

    const handleMessage = async () => {
        if (!user) {
            router.push('/(auth)/login');
            return;
        }
        if (!listing) return;

        const { data: existing } = await supabase
            .from('conversations')
            .select('id')
            .eq('listing_id', listing.id)
            .eq('buyer_id', user.id)
            .single();

        if (existing) {
            router.push(`/conversation/${existing.id}`);
        } else {
            const { data: newConvo } = await supabase
                .from('conversations')
                .insert({
                    listing_id: listing.id,
                    buyer_id: user.id,
                    seller_id: listing.user_id,
                })
                .select()
                .single();

            if (newConvo) {
                router.push(`/conversation/${newConvo.id}`);
            }
        }
    };

    const handleWhatsApp = () => {
        if (!listing?.profile) return;
        const message = `Hi, I saw your ${listing.make} ${listing.model} listed on Wreckd for ${formatPrice(listing.price)}. Is it still available?`;
        const url = `https://wa.me/?text=${encodeURIComponent(message)}`;
        Linking.openURL(url);
    };

    const handleSaveSearch = async () => {
        if (!user) {
            router.push('/(auth)/login');
            return;
        }
        if (!listing || listing.id.startsWith('mock-')) {
            Alert.alert('Not available yet', 'Save search works once live listings are connected.');
            return;
        }

        const criteria = {
            make: listing.make,
            model: listing.model,
            provinces: [listing.province],
            damageTypes: [listing.damage_type],
        };

        const { error } = await supabase.from('saved_searches').insert({
            user_id: user.id,
            criteria,
            notifications_enabled: true,
        });

        if (error) {
            Alert.alert('Could not save search', error.message);
            return;
        }

        Alert.alert('Search saved', 'We will notify you when similar listings go live.');
    };

    if (loading) {
        return (
            <SafeAreaView style={styles.loadingContainer}>
                <ActivityIndicator color={colors.primary} size="large" />
            </SafeAreaView>
        );
    }

    if (!listing) {
        return (
            <SafeAreaView style={styles.loadingContainer}>
                <Text style={styles.errorText}>Listing not found</Text>
            </SafeAreaView>
        );
    }

    const photos = listing.photos || [];
    const sellerName = listing.profile?.full_name?.split(' ')[0] || 'this seller';
    const photoUrls = photos.map((photo) => photo.url);

    return (
        <View style={styles.container}>
            <ScrollView
                style={styles.scroll}
                showsVerticalScrollIndicator={false}
                onScroll={(event) => {
                    const offsetY = event.nativeEvent.contentOffset.y;
                    const nextVisible = offsetY > STICKY_HEADER_OFFSET;
                    setShowStickyHeader((prev) => (prev === nextVisible ? prev : nextVisible));
                }}
                scrollEventThrottle={16}
            >
                <View style={styles.photoSection}>
                    <FlatList
                        data={photos}
                        horizontal
                        pagingEnabled
                        showsHorizontalScrollIndicator={false}
                        onMomentumScrollEnd={(e) => {
                            const index = Math.round(e.nativeEvent.contentOffset.x / width);
                            setCurrentPhoto(index);
                        }}
                        renderItem={({ item, index }) => (
                            <TouchableOpacity
                                activeOpacity={0.96}
                                onPress={() => {
                                    setGalleryIndex(index);
                                    setGalleryVisible(true);
                                }}
                            >
                                <Image
                                    source={{ uri: item.url }}
                                    style={styles.photo}
                                    resizeMode="cover"
                                />
                            </TouchableOpacity>
                        )}
                        keyExtractor={(item) => item.id}
                        ListEmptyComponent={
                            <View style={[styles.photo, styles.photoPlaceholder]}>
                                <CarProfile size={48} color={colors.textTertiary} weight="duotone" />
                                <Text style={styles.photoPlaceholderLabel}>No photos</Text>
                            </View>
                        }
                    />

                    <TouchableOpacity
                        style={styles.backButton}
                        onPress={() => router.back()}
                    >
                        <ArrowLeft size={20} color={colors.textPrimary} weight="bold" />
                    </TouchableOpacity>

                    {photos.length > 0 && (
                        <View style={styles.photoCounter}>
                            <Text style={styles.photoCounterText}>
                                {currentPhoto + 1}/{photos.length}
                            </Text>
                        </View>
                    )}

                    <TouchableOpacity style={styles.saveButton} onPress={handleSave}>
                        <Heart
                            size={19}
                            color={isSaved ? colors.danger : colors.textSecondary}
                            weight={isSaved ? 'fill' : 'regular'}
                        />
                    </TouchableOpacity>
                </View>

                <View style={styles.section}>
                    <Text style={styles.title}>
                        {listing.year} {listing.make} {listing.model}
                    </Text>
                    <Text style={styles.price}>{formatPrice(listing.price)}</Text>
                    {listing.negotiable && (
                        <Text style={styles.negotiable}>Negotiable</Text>
                    )}

                    <View style={styles.metaRow}>
                        <Badge label={listing.damage_type} variant="damage" size="md" />
                        <View style={styles.metaInline}>
                            <MapPin size={13} color={colors.textSecondary} weight="regular" />
                            <Text style={styles.metaText}>
                                {listing.city}, {listing.province}
                            </Text>
                        </View>
                    </View>

                    <View style={styles.statsRow}>
                        <View style={styles.statInline}>
                            <Eye size={12} color={colors.textTertiary} weight="regular" />
                            <Text style={styles.statText}>{listing.views_count} views</Text>
                        </View>
                        <View style={styles.statInline}>
                            <Heart size={12} color={colors.textTertiary} weight="regular" />
                            <Text style={styles.statText}>{listing.saves_count} saves</Text>
                        </View>
                        <View style={styles.statInline}>
                            <Calendar size={12} color={colors.textTertiary} weight="regular" />
                            <Text style={styles.statText}>Listed {formatDate(listing.created_at)}</Text>
                        </View>
                    </View>
                </View>

                <View style={styles.section}>
                    <Text style={styles.sectionTitle}>Damage Details</Text>
                    <View style={styles.detailGrid}>
                        <View style={styles.detailItem}>
                            <Text style={styles.detailLabel}>Type</Text>
                            <Text style={styles.detailValue}>{listing.damage_type}</Text>
                        </View>
                        <View style={styles.detailItem}>
                            <Text style={styles.detailLabel}>Complexity</Text>
                            <Badge label={listing.repair_complexity} variant="complexity" size="md" />
                        </View>
                    </View>
                    <Text style={styles.damageDescription}>{listing.damage_description}</Text>
                    {listing.auction_origin && listing.auction_house && (
                        <View style={styles.auctionOrigin}>
                            <Badge label="Auction Origin" variant="auction" size="md" />
                            <Text style={styles.auctionHouse}>{listing.auction_house}</Text>
                        </View>
                    )}
                </View>

                <View style={styles.section}>
                    <Text style={styles.sectionTitle}>Vehicle Details</Text>
                    <View style={styles.detailGrid}>
                        {listing.mileage && (
                            <View style={styles.detailItem}>
                                <Text style={styles.detailLabel}>Mileage</Text>
                                <Text style={styles.detailValue}>
                                    {listing.mileage.toLocaleString()} km
                                </Text>
                            </View>
                        )}
                        <View style={styles.detailItem}>
                            <Text style={styles.detailLabel}>Transmission</Text>
                            <Text style={styles.detailValue}>{listing.transmission}</Text>
                        </View>
                        <View style={styles.detailItem}>
                            <Text style={styles.detailLabel}>Fuel</Text>
                            <Text style={styles.detailValue}>{listing.fuel_type}</Text>
                        </View>
                        <View style={styles.detailItem}>
                            <Text style={styles.detailLabel}>Drive</Text>
                            <Text style={[styles.detailValue, styles.detailValueRaw]}>
                                {formatDriveType(listing.drive_type)}
                            </Text>
                        </View>
                        {listing.vin && (
                            <View style={styles.detailItem}>
                                <Text style={styles.detailLabel}>VIN</Text>
                                <Text style={styles.detailValue}>{listing.vin}</Text>
                            </View>
                        )}
                        {listing.service_history !== 'unknown' && (
                            <View style={styles.detailItem}>
                                <Text style={styles.detailLabel}>Service History</Text>
                                <Text style={styles.detailValue}>{listing.service_history}</Text>
                            </View>
                        )}
                    </View>
                </View>

                {listing.profile && (
                    <View style={styles.section}>
                        <Text style={styles.sectionTitle}>Seller</Text>
                        <View style={styles.sellerRow}>
                            <Avatar name={listing.profile.full_name} size={48} />
                            <View style={styles.sellerInfo}>
                                <Text style={styles.sellerName}>{listing.profile.full_name}</Text>
                                <Text style={styles.sellerMeta}>
                                    Member since {formatDate(listing.profile.created_at)}
                                </Text>
                            </View>
                        </View>
                        {otherListings.length > 0 && (
                            <View style={styles.otherListingsSection}>
                                <Text style={styles.otherListingsTitle}>
                                    Other listings by {sellerName}
                                </Text>
                                <FlatList
                                    data={otherListings}
                                    horizontal
                                    showsHorizontalScrollIndicator={false}
                                    keyExtractor={(item) => item.id}
                                    contentContainerStyle={styles.otherListingsList}
                                    renderItem={({ item }) => {
                                        const photo = item.photos?.[0]?.url;
                                        return (
                                            <TouchableOpacity
                                                style={styles.otherListingCard}
                                                activeOpacity={0.85}
                                                onPress={() => router.push(`/listing/${item.id}`)}
                                            >
                                                {photo ? (
                                                    <Image
                                                        source={{ uri: photo }}
                                                        style={styles.otherListingImage}
                                                        resizeMode="cover"
                                                    />
                                                ) : (
                                                    <View style={[styles.otherListingImage, styles.otherListingPlaceholder]}>
                                                        <CarProfile
                                                            size={24}
                                                            color={colors.textTertiary}
                                                            weight="duotone"
                                                        />
                                                    </View>
                                                )}
                                                <Text style={styles.otherListingName} numberOfLines={1}>
                                                    {item.year} {item.make} {item.model}
                                                </Text>
                                                <Text style={styles.otherListingPrice}>
                                                    {formatPrice(item.price)}
                                                </Text>
                                            </TouchableOpacity>
                                        );
                                    }}
                                />
                            </View>
                        )}
                    </View>
                )}

                <View style={styles.section}>
                    <View style={styles.saveSearchBanner}>
                        <View style={styles.saveSearchCopy}>
                            <Text style={styles.saveSearchTitle}>Want to see more like this?</Text>
                            <Text style={styles.saveSearchText}>Save search</Text>
                        </View>
                        <TouchableOpacity style={styles.saveSearchButton} onPress={handleSaveSearch}>
                            <Text style={styles.saveSearchButtonText}>Save</Text>
                        </TouchableOpacity>
                    </View>
                </View>

                <TouchableOpacity style={styles.reportLink}>
                    <Text style={styles.reportText}>Report this listing</Text>
                </TouchableOpacity>

                <View style={{ height: 100 }} />
            </ScrollView>

            <View style={styles.actionBar}>
                <Button
                    title="Message Seller"
                    onPress={handleMessage}
                    size="lg"
                    style={styles.messageButton}
                />
                <TouchableOpacity style={styles.whatsappButton} onPress={handleWhatsApp}>
                    <Text style={styles.whatsappText}>WhatsApp</Text>
                </TouchableOpacity>
            </View>

            {showStickyHeader && (
                <View style={styles.stickyHeader}>
                    <TouchableOpacity
                        style={styles.stickyBackButton}
                        onPress={() => router.back()}
                    >
                        <ArrowLeft size={18} color={colors.textPrimary} weight="bold" />
                    </TouchableOpacity>
                    <View style={styles.stickyHeaderCopy}>
                        <Text style={styles.stickyHeaderTitle} numberOfLines={1}>
                            {listing.year} {listing.make} {listing.model}
                        </Text>
                        <Text style={styles.stickyHeaderPrice}>{formatPrice(listing.price)}</Text>
                    </View>
                </View>
            )}

            <FullscreenGallery
                visible={galleryVisible}
                photos={photoUrls}
                initialIndex={galleryIndex}
                onClose={() => setGalleryVisible(false)}
            />
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: colors.background,
    },
    scroll: {
        flex: 1,
    },
    loadingContainer: {
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: colors.background,
    },
    errorText: {
        ...typography.body,
        fontSize: fontSize.base,
        color: colors.textSecondary,
    },
    photoSection: {
        position: 'relative',
    },
    photo: {
        width,
        height: HERO_HEIGHT,
    },
    photoPlaceholder: {
        backgroundColor: colors.surfaceMuted,
        alignItems: 'center',
        justifyContent: 'center',
        gap: spacing.sm,
    },
    photoPlaceholderLabel: {
        ...typography.body,
        fontSize: fontSize.sm,
        color: colors.textTertiary,
    },
    backButton: {
        position: 'absolute',
        top: 50,
        left: spacing.base,
        width: 40,
        height: 40,
        borderRadius: 20,
        backgroundColor: 'rgba(255,255,255,0.9)',
        alignItems: 'center',
        justifyContent: 'center',
        ...shadows.sm,
    },
    photoCounter: {
        position: 'absolute',
        bottom: spacing.md,
        right: spacing.base,
        backgroundColor: 'rgba(0,0,0,0.5)',
        paddingHorizontal: spacing.md,
        paddingVertical: spacing.xs,
        borderRadius: borderRadius.full,
    },
    photoCounterText: {
        ...typography.bodyMedium,
        fontSize: fontSize.xs,
        color: colors.textInverse,
    },
    saveButton: {
        position: 'absolute',
        top: 50,
        right: spacing.base,
        width: 40,
        height: 40,
        borderRadius: 20,
        backgroundColor: 'rgba(255,255,255,0.9)',
        alignItems: 'center',
        justifyContent: 'center',
        ...shadows.sm,
    },
    section: {
        backgroundColor: colors.surface,
        padding: spacing.lg,
        marginBottom: spacing.sm,
    },
    sectionTitle: {
        ...typography.heading,
        fontSize: fontSize.lg,
        color: colors.textPrimary,
        marginBottom: spacing.base,
    },
    title: {
        ...typography.heading,
        fontSize: fontSize['2xl'],
        color: colors.textPrimary,
        marginBottom: spacing.xs,
    },
    price: {
        ...typography.heading,
        fontSize: fontSize['2xl'],
        color: colors.primary,
        marginBottom: spacing.xs,
    },
    negotiable: {
        ...typography.bodyMedium,
        fontSize: fontSize.sm,
        color: colors.primary,
        marginBottom: spacing.md,
    },
    metaRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.md,
        marginBottom: spacing.md,
    },
    metaInline: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
    },
    metaText: {
        ...typography.body,
        fontSize: fontSize.sm,
        color: colors.textSecondary,
    },
    statsRow: {
        flexDirection: 'row',
        gap: spacing.lg,
        paddingTop: spacing.md,
        borderTopWidth: 1,
        borderTopColor: colors.borderLight,
    },
    statInline: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
    },
    statText: {
        ...typography.body,
        fontSize: fontSize.xs,
        color: colors.textTertiary,
    },
    detailGrid: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: spacing.md,
        marginBottom: spacing.base,
    },
    detailItem: {
        width: '45%',
        gap: spacing.xs,
    },
    detailLabel: {
        ...typography.body,
        fontSize: fontSize.xs,
        color: colors.textTertiary,
        textTransform: 'uppercase',
        letterSpacing: 0.5,
    },
    detailValue: {
        ...typography.bodyMedium,
        fontSize: fontSize.base,
        color: colors.textPrimary,
        textTransform: 'capitalize',
    },
    detailValueRaw: {
        textTransform: 'none',
    },
    damageDescription: {
        ...typography.body,
        fontSize: fontSize.base,
        color: colors.textSecondary,
        lineHeight: 22,
    },
    auctionOrigin: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.sm,
        marginTop: spacing.md,
    },
    auctionHouse: {
        ...typography.bodyMedium,
        fontSize: fontSize.sm,
        color: colors.textSecondary,
    },
    sellerRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.md,
    },
    sellerInfo: {
        flex: 1,
    },
    sellerName: {
        ...typography.bodySemiBold,
        fontSize: fontSize.base,
        color: colors.textPrimary,
    },
    sellerMeta: {
        ...typography.body,
        fontSize: fontSize.sm,
        color: colors.textTertiary,
    },
    otherListingsSection: {
        marginTop: spacing.lg,
    },
    otherListingsTitle: {
        ...typography.bodySemiBold,
        fontSize: fontSize.base,
        color: colors.textPrimary,
        marginBottom: spacing.sm,
    },
    otherListingsList: {
        gap: spacing.md,
        paddingRight: spacing.base,
    },
    otherListingCard: {
        width: 152,
    },
    otherListingImage: {
        width: '100%',
        height: 108,
        borderRadius: borderRadius.base,
        marginBottom: spacing.sm,
        backgroundColor: colors.surfaceMuted,
    },
    otherListingPlaceholder: {
        alignItems: 'center',
        justifyContent: 'center',
    },
    otherListingName: {
        ...typography.bodySemiBold,
        fontSize: fontSize.sm,
        color: colors.textPrimary,
        marginBottom: 2,
    },
    otherListingPrice: {
        ...typography.heading,
        fontSize: fontSize.sm,
        color: colors.primary,
    },
    saveSearchBanner: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: spacing.md,
        padding: spacing.base,
        borderRadius: borderRadius.md,
        backgroundColor: colors.primaryLight,
    },
    saveSearchCopy: {
        flex: 1,
        gap: 2,
    },
    saveSearchTitle: {
        ...typography.bodySemiBold,
        fontSize: fontSize.base,
        color: colors.textPrimary,
    },
    saveSearchText: {
        ...typography.body,
        fontSize: fontSize.sm,
        color: colors.textSecondary,
    },
    saveSearchButton: {
        height: 36,
        paddingHorizontal: spacing.base,
        borderRadius: borderRadius.base,
        backgroundColor: colors.surface,
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: 1,
        borderColor: colors.primaryMuted,
    },
    saveSearchButtonText: {
        ...typography.bodySemiBold,
        fontSize: fontSize.sm,
        color: colors.primary,
    },
    reportLink: {
        alignItems: 'center',
        paddingVertical: spacing.lg,
    },
    reportText: {
        ...typography.body,
        fontSize: fontSize.sm,
        color: colors.textTertiary,
        textDecorationLine: 'underline',
    },
    actionBar: {
        position: 'absolute',
        bottom: 0,
        left: 0,
        right: 0,
        flexDirection: 'row',
        gap: spacing.md,
        padding: spacing.base,
        paddingBottom: spacing['2xl'],
        backgroundColor: colors.background,
    },
    messageButton: {
        flex: 1,
    },
    whatsappButton: {
        height: 56,
        paddingHorizontal: spacing.lg,
        borderRadius: borderRadius.md,
        backgroundColor: colors.surface,
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: 1.5,
        borderColor: colors.primary,
    },
    whatsappText: {
        ...typography.bodySemiBold,
        fontSize: fontSize.base,
        color: colors.primary,
    },
    stickyHeader: {
        position: 'absolute',
        top: 0,
        left: 0,
        right: 0,
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.md,
        paddingTop: Constants.statusBarHeight + spacing.sm,
        paddingBottom: spacing.sm,
        paddingHorizontal: spacing.base,
        backgroundColor: colors.surface,
        borderBottomWidth: 1,
        borderBottomColor: colors.borderLight,
    },
    stickyBackButton: {
        width: 36,
        height: 36,
        borderRadius: 18,
        backgroundColor: colors.surface,
        alignItems: 'center',
        justifyContent: 'center',
        ...shadows.sm,
    },
    stickyHeaderCopy: {
        flex: 1,
    },
    stickyHeaderTitle: {
        ...typography.bodySemiBold,
        fontSize: fontSize.sm,
        color: colors.textPrimary,
    },
    stickyHeaderPrice: {
        ...typography.heading,
        fontSize: fontSize.base,
        color: colors.primary,
    },
});
