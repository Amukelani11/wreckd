import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
    ActivityIndicator,
    Alert,
    Animated,
    FlatList,
    Image,
    Linking,
    ScrollView,
    StyleSheet,
    Switch,
    Text,
    TouchableOpacity,
    useWindowDimensions,
    View,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { router, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
    ArrowLeft,
    ArrowUpRight,
    BookmarkSimple,
    Buildings,
    Calendar,
    Eye,
    MapPin,
    WarningCircle,
} from 'phosphor-react-native';
import { supabase } from '../../src/lib/supabase';
import { AuctionLot } from '../../src/types';
import { MOCK_AUCTION_LOTS } from '../../src/data/mockAuctionLots';
import { borderRadius, colors, fontSize, shadows, spacing, typography } from '../../src/theme';
import FullscreenGallery from '../../src/components/FullscreenGallery';

type DetailItem = {
    label: string;
    value: string;
};

const TIMED_BADGE = '#2563EB';
const MEDIUM_ORANGE = '#FF914D';
const SEPARATOR = ' \u00B7 ';

function formatVehicleText(value: string | null | undefined) {
    if (!value) return '';

    return value
        .split(/\s+/)
        .filter(Boolean)
        .map((word) => {
            if (/^[A-Z0-9-]{1,3}$/.test(word)) return word;
            if (/^\d/.test(word)) return word.toUpperCase();

            const lower = word.toLowerCase();
            return lower.charAt(0).toUpperCase() + lower.slice(1);
        })
        .join(' ');
}

function formatLotTitle(lot: AuctionLot) {
    return [lot.year, formatVehicleText(lot.make), formatVehicleText(lot.model)]
        .filter(Boolean)
        .join(' ');
}

function formatDate(dateStr: string | null | undefined) {
    if (!dateStr) return 'Date to be confirmed';
    return new Date(dateStr).toLocaleDateString('en-ZA', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
    });
}

function formatMileage(mileage: number | null) {
    if (!mileage) return null;
    return `${mileage.toLocaleString('en-ZA')} km`;
}

function formatPresenceValue(value: string | null | undefined) {
    if (!value) return null;
    return value.charAt(0).toUpperCase() + value.slice(1).toLowerCase();
}

function getAuctionDateTime(lot: AuctionLot) {
    if (lot.auction_type === 'timed' && lot.auction_close_time) {
        return new Date(lot.auction_close_time);
    }

    if (lot.auction_start_time) {
        return new Date(lot.auction_start_time);
    }

    if (!lot.auction_date) return null;
    const [year, month, day] = lot.auction_date.split('-').map(Number);
    const [hours = 0, minutes = 0] = (lot.auction_time || '00:00').split(':').map(Number);
    return new Date(year, month - 1, day, hours, minutes);
}

function formatTime(date: Date | null) {
    if (!date) return null;
    return date
        .toLocaleTimeString('en-US', {
            hour: 'numeric',
            minute: '2-digit',
            hour12: true,
        })
        .replace(' ', '')
        .toLowerCase();
}

function formatShortDate(date: Date | null) {
    if (!date) return null;
    return date
        .toLocaleDateString('en-ZA', {
            weekday: 'short',
            day: 'numeric',
            month: 'short',
        })
        .replace(',', '');
}

function formatLongDate(date: Date | null) {
    if (!date) return 'Date to be confirmed';
    return `${date.toLocaleDateString('en-ZA', {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        year: 'numeric',
    })} at ${formatTime(date)}`;
}

function getCountdownState(lot: AuctionLot | null) {
    const auctionDateTime = lot ? getAuctionDateTime(lot) : null;

    if (!auctionDateTime) {
        return {
            backgroundColor: '#E8E1D8',
            textColor: colors.textPrimary,
            label: 'Date to be confirmed',
            badgeLabel: null,
            bold: false,
            urgent: false,
        };
    }

    const today = new Date();
    const startOfToday = new Date(today.getFullYear(), today.getMonth(), today.getDate());
    const startOfAuctionDay = new Date(
        auctionDateTime.getFullYear(),
        auctionDateTime.getMonth(),
        auctionDateTime.getDate()
    );
    const daysUntil = Math.round(
        (startOfAuctionDay.getTime() - startOfToday.getTime()) / (1000 * 60 * 60 * 24)
    );
    const shortDate = formatShortDate(auctionDateTime);
    const time = formatTime(auctionDateTime);
    const verb = lot?.auction_type === 'timed' ? 'Closes' : 'Starts';

    if (daysUntil <= 0) {
        return {
            backgroundColor: colors.primary,
            textColor: colors.textInverse,
            label: `Today${SEPARATOR}${verb} ${time}`,
            badgeLabel: lot?.auction_type?.toUpperCase() || null,
            bold: true,
            urgent: true,
        };
    }

    if (daysUntil <= 2) {
        return {
            backgroundColor: MEDIUM_ORANGE,
            textColor: colors.textInverse,
            label:
                daysUntil === 1
                    ? `Tomorrow${SEPARATOR}${shortDate}${SEPARATOR}${time}`
                    : `${daysUntil} days away${SEPARATOR}${shortDate}${SEPARATOR}${time}`,
            badgeLabel: lot?.auction_type?.toUpperCase() || null,
            bold: true,
            urgent: false,
        };
    }

    if (daysUntil <= 7) {
        return {
            backgroundColor: colors.primaryLight,
            textColor: colors.primary,
            label: `${daysUntil} days away${SEPARATOR}${shortDate}`,
            badgeLabel: lot?.auction_type?.toUpperCase() || null,
            bold: false,
            urgent: false,
        };
    }

    return {
        backgroundColor: '#E8E1D8',
        textColor: colors.textPrimary,
        label: `${shortDate}${SEPARATOR}${time}`,
        badgeLabel: lot?.auction_type?.toUpperCase() || null,
        bold: false,
        urgent: false,
    };
}

function getAuctionTypeDescription(lot: AuctionLot | null) {
    if (lot?.auction_type === 'timed') {
        return 'Bidding closes on the auction date. Bid anytime before then.';
    }

    if (lot?.auction_type === 'live') {
        return 'You must be registered and present online at the start time to bid competitively.';
    }

    return null;
}

function getVehicleCodeDescription(vehicleCode: string | null) {
    if (!vehicleCode) return null;
    const normalized = vehicleCode.toLowerCase();

    if (normalized.includes('2')) {
        return 'This vehicle is roadworthy and can be re-licensed without inspection.';
    }

    if (normalized.includes('3')) {
        return 'This vehicle has been written off. It requires a roadworthy inspection and recoding process before it can be licensed.';
    }

    return null;
}

function getVehicleCodeStatus(vehicleCode: string | null) {
    if (!vehicleCode) return null;
    const normalized = vehicleCode.toLowerCase();
    if (normalized.includes('2')) return 'Roadworthy';
    if (normalized.includes('3')) return 'Written Off';
    return null;
}

function getVehicleCodeColors(vehicleCode: string | null) {
    if (vehicleCode?.toLowerCase().includes('2')) {
        return { backgroundColor: '#ECFDF5', color: colors.success };
    }

    if (vehicleCode?.toLowerCase().includes('3')) {
        return { backgroundColor: '#FEF2F2', color: colors.danger };
    }

    return { backgroundColor: '#F3F1EC', color: colors.textSecondary };
}

function getAuctionTypePillColors(type: AuctionLot['auction_type']) {
    return { color: type === 'timed' ? TIMED_BADGE : colors.primary };
}

function getSimilarLots(lot: AuctionLot | null, lots: AuctionLot[]) {
    if (!lot) return [];

    return lots
        .filter((item) => item.id !== lot.id)
        .filter(
            (item) =>
                (item.make && item.make === lot.make) ||
                (item.province && item.province === lot.province) ||
                item.auction_house_name === lot.auction_house_name
        )
        .slice(0, 6);
}

export default function AuctionLotDetailScreen() {
    const { id } = useLocalSearchParams<{ id: string }>();
    const insets = useSafeAreaInsets();
    const { width } = useWindowDimensions();
    const heroHeight = width * 0.82;
    const pulse = useRef(new Animated.Value(1)).current;
    const [lot, setLot] = useState<AuctionLot | null>(null);
    const [allLots, setAllLots] = useState<AuctionLot[]>(MOCK_AUCTION_LOTS);
    const [loading, setLoading] = useState(true);
    const [currentPhoto, setCurrentPhoto] = useState(0);
    const [isWatched, setIsWatched] = useState(false);
    const [showStickyHeader, setShowStickyHeader] = useState(false);
    const [galleryVisible, setGalleryVisible] = useState(false);
    const [galleryIndex, setGalleryIndex] = useState(0);

    useEffect(() => {
        let isMounted = true;

        async function loadAuctionLot() {
            setLoading(true);
            setCurrentPhoto(0);

            const mockLot = MOCK_AUCTION_LOTS.find((item) => item.id === id) || null;
            let nextLot = mockLot;
            let nextPool = MOCK_AUCTION_LOTS;

            if (!mockLot && id) {
                const { data: remoteLot } = await supabase
                    .from('auction_lots')
                    .select('*')
                    .eq('id', id)
                    .single();

                if (remoteLot) {
                    nextLot = remoteLot as AuctionLot;
                }
            }

            const { data: remoteLots } = await supabase
                .from('auction_lots')
                .select('*')
                .eq('is_active', true)
                .order('auction_date', { ascending: true });

            if (remoteLots && remoteLots.length > 0) {
                nextPool = remoteLots as AuctionLot[];
            }

            if (!isMounted) return;

            setLot(nextLot);
            setAllLots(nextPool);
            setIsWatched(Boolean(nextLot?.is_watched));
            setLoading(false);
        }

        loadAuctionLot();

        return () => {
            isMounted = false;
        };
    }, [id]);

    const countdown = useMemo(() => getCountdownState(lot), [lot]);
    const auctionDateTime = useMemo(() => (lot ? getAuctionDateTime(lot) : null), [lot]);
    const auctionExplanation = useMemo(() => getAuctionTypeDescription(lot), [lot]);
    const codeDescription = useMemo(
        () => getVehicleCodeDescription(lot?.vehicle_code || null),
        [lot]
    );
    const codeStatus = useMemo(() => getVehicleCodeStatus(lot?.vehicle_code || null), [lot]);
    const similarLots = useMemo(() => getSimilarLots(lot, allLots), [allLots, lot]);
    const detailRows = useMemo<DetailItem[]>(() => {
        if (!lot) return [];

        return [
            { label: 'Mileage', value: formatMileage(lot.mileage) || '' },
            { label: 'Transmission', value: lot.transmission || '' },
            { label: 'Fuel', value: lot.fuel_type || '' },
            { label: 'Drive', value: lot.drive_type || '' },
        ].filter((item) => Boolean(item.value));
    }, [lot]);
    const conditionDetails = useMemo<DetailItem[]>(
        () =>
            lot
                ? [
                    lot.has_keys
                        ? { label: 'Keys', value: formatPresenceValue(lot.has_keys) || lot.has_keys }
                        : null,
                    lot.starts
                        ? { label: 'Starts', value: formatPresenceValue(lot.starts) || lot.starts }
                        : null,
                    lot.has_battery
                        ? {
                            label: 'Battery',
                            value: formatPresenceValue(lot.has_battery) || lot.has_battery,
                        }
                        : null,
                ].filter((item): item is DetailItem => Boolean(item))
                : [],
        [lot]
    );
    const viewsCount = lot?.views_count ?? 0;
    const savesCount = lot?.saves_count ?? 0;

    useEffect(() => {
        if (!countdown.urgent) {
            pulse.stopAnimation();
            pulse.setValue(1);
            return;
        }

        const animation = Animated.loop(
            Animated.sequence([
                Animated.timing(pulse, {
                    toValue: 1.03,
                    duration: 850,
                    useNativeDriver: true,
                }),
                Animated.timing(pulse, {
                    toValue: 1,
                    duration: 850,
                    useNativeDriver: true,
                }),
            ])
        );

        animation.start();

        return () => {
            animation.stop();
            pulse.setValue(1);
        };
    }, [countdown.urgent, pulse]);

    if (loading) {
        return (
            <View style={styles.loadingContainer}>
                <StatusBar style="light" />
                <ActivityIndicator size="large" color={colors.primary} />
            </View>
        );
    }

    if (!lot) {
        return (
            <View style={styles.loadingContainer}>
                <Text style={styles.errorText}>Auction lot not found.</Text>
            </View>
        );
    }

    const handleSaveSearch = () => {
        Alert.alert(
            'Save search',
            `We will notify you when more ${lot.make || 'auction'} lots like this are added.`
        );
    };

    const vehicleCodeColors = getVehicleCodeColors(lot.vehicle_code);
    const auctionTypeColors = getAuctionTypePillColors(lot.auction_type || null);
    const photos = lot.photo_urls || [];

    return (
        <View style={styles.screen}>
            <StatusBar style="light" />

            <ScrollView
                style={styles.scroll}
                contentContainerStyle={[
                    styles.scrollContent,
                    { paddingBottom: 128 + insets.bottom },
                ]}
                showsVerticalScrollIndicator={false}
                onScroll={(event) => {
                    const offsetY = event.nativeEvent.contentOffset.y;
                    const nextVisible = offsetY > heroHeight - 72;
                    setShowStickyHeader((prev) => (prev === nextVisible ? prev : nextVisible));
                }}
                scrollEventThrottle={16}
            >
                <View style={[styles.photoSection, { height: heroHeight }]}>
                    {photos.length > 0 ? (
                        <FlatList
                            data={photos}
                            horizontal
                            pagingEnabled
                            showsHorizontalScrollIndicator={false}
                            keyExtractor={(item, index) => `${item}-${index}`}
                            onMomentumScrollEnd={(event) => {
                                const nextIndex = Math.round(
                                    event.nativeEvent.contentOffset.x /
                                        event.nativeEvent.layoutMeasurement.width
                                );
                                setCurrentPhoto(nextIndex);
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
                                        source={{ uri: item }}
                                        style={[styles.photo, { width, height: heroHeight }]}
                                        resizeMode="cover"
                                    />
                                </TouchableOpacity>
                            )}
                        />
                    ) : (
                        <View style={[styles.photoPlaceholder, { height: heroHeight }]}>
                            <Image
                                source={require('../../assets/WRECKEDlogo.png')}
                                style={styles.placeholderLogo}
                                resizeMode="contain"
                            />
                            <Text style={styles.placeholderText}>Photos not yet available</Text>
                        </View>
                    )}

                    <TouchableOpacity
                        style={[styles.floatingButton, { top: insets.top + 12, left: 16 }]}
                        onPress={() => router.back()}
                        accessibilityRole="button"
                        accessibilityLabel="Go back"
                    >
                        <ArrowLeft size={20} color={colors.textPrimary} weight="bold" />
                    </TouchableOpacity>

                    <TouchableOpacity
                        style={[styles.floatingButton, { top: insets.top + 12, right: 16 }]}
                        onPress={() => setIsWatched((current) => !current)}
                        accessibilityRole="button"
                        accessibilityLabel={isWatched ? 'Remove lot from watchlist' : 'Watch this lot'}
                    >
                        <BookmarkSimple
                            size={20}
                            color={isWatched ? colors.primary : colors.textPrimary}
                            weight={isWatched ? 'fill' : 'regular'}
                        />
                    </TouchableOpacity>

                    {photos.length > 0 ? (
                        <View style={styles.photoCounter}>
                            <Text style={styles.photoCounterText}>
                                {currentPhoto + 1}/{photos.length}
                            </Text>
                        </View>
                    ) : null}
                </View>

                <View
                    style={[
                        styles.countdownBanner,
                        { backgroundColor: countdown.backgroundColor },
                    ]}
                >
                    <Text
                        style={[
                            styles.countdownText,
                            {
                                color: countdown.textColor,
                                fontFamily: countdown.bold
                                    ? typography.heading.fontFamily
                                    : typography.bodySemiBold.fontFamily,
                            },
                        ]}
                    >
                        {countdown.label}
                    </Text>

                    {countdown.badgeLabel ? (
                        <View style={styles.bannerBadge}>
                            <Text style={[styles.bannerBadgeText, { color: auctionTypeColors.color }]}>
                                {countdown.badgeLabel}
                            </Text>
                        </View>
                    ) : null}
                </View>

                <View style={styles.card}>
                    <Text style={styles.lotNumber}>Lot #{lot.lot_number || lot.lot_id}</Text>
                    <Text style={styles.title}>{formatLotTitle(lot)}</Text>

                    <View style={styles.auctionHouseRow}>
                        <Buildings size={14} color={colors.textSecondary} weight="regular" />
                        <Text style={styles.metaText}>{lot.auction_house_name}</Text>
                        {lot.province ? (
                            <>
                                <MapPin size={14} color={colors.textSecondary} weight="fill" />
                                <Text style={styles.metaText}>{lot.province}</Text>
                            </>
                        ) : null}
                    </View>

                    <View style={styles.statsRow}>
                        <View style={styles.statInline}>
                            <Eye size={12} color={colors.textTertiary} weight="regular" />
                            <Text style={styles.statText}>{viewsCount} views</Text>
                        </View>
                        <View style={styles.statInline}>
                            <BookmarkSimple size={12} color={colors.textTertiary} weight="regular" />
                            <Text style={styles.statText}>{savesCount} saves</Text>
                        </View>
                        <View style={styles.statInline}>
                            <Calendar size={12} color={colors.textTertiary} weight="regular" />
                            <Text style={styles.statText}>Added {formatDate(lot.scraped_at)}</Text>
                        </View>
                    </View>

                    <View style={styles.divider} />

                    {(lot.vehicle_code || codeStatus || conditionDetails.length > 0) ? (
                        <>
                            <View style={styles.sectionGroup}>
                                <Text style={styles.sectionTitle}>Condition Details</Text>

                                <View style={styles.detailGrid}>
                                    {lot.vehicle_code ? (
                                        <View style={styles.detailCell}>
                                            <Text style={styles.detailLabel}>Vehicle Code</Text>
                                            <Text style={[styles.detailValue, { color: vehicleCodeColors.color }]}>
                                                {lot.vehicle_code}
                                            </Text>
                                        </View>
                                    ) : null}
                                    {codeStatus ? (
                                        <View style={styles.detailCell}>
                                            <Text style={styles.detailLabel}>Status</Text>
                                            <Text style={styles.detailValue}>{codeStatus}</Text>
                                        </View>
                                    ) : null}
                                </View>

                                {codeDescription ? (
                                    <Text style={styles.damageDescription}>{codeDescription}</Text>
                                ) : null}

                                {conditionDetails.length > 0 ? (
                                    <View style={styles.conditionDetailRow}>
                                        {conditionDetails.map((item) => (
                                            <View key={item.label} style={styles.conditionDetailCell}>
                                                <Text style={styles.detailLabel}>{item.label}</Text>
                                                <Text style={styles.detailValue}>{item.value}</Text>
                                            </View>
                                        ))}
                                    </View>
                                ) : null}
                            </View>
                            <View style={styles.divider} />
                        </>
                    ) : null}

                    {detailRows.length > 0 ? (
                        <>
                            <Text style={styles.sectionTitle}>Vehicle Details</Text>
                            <View style={styles.detailGrid}>
                                {detailRows.map((item) => (
                                    <View key={item.label} style={styles.detailCell}>
                                        <Text style={styles.detailLabel}>{item.label}</Text>
                                        <Text style={styles.detailValue}>{item.value}</Text>
                                    </View>
                                ))}
                            </View>
                            <View style={styles.divider} />
                        </>
                    ) : null}

                    <View style={styles.sectionGroup}>
                        <Text style={styles.sectionTitle}>Auction Details</Text>

                        <View style={styles.infoRow}>
                            <Text style={styles.infoLabel}>Auction date</Text>
                            <Text style={styles.infoValue}>{formatLongDate(auctionDateTime)}</Text>
                        </View>

                        <View style={styles.infoRow}>
                            <Text style={styles.infoLabel}>Auction house</Text>
                            <TouchableOpacity onPress={() => Linking.openURL(lot.source_url)}>
                                <Text style={styles.infoLink}>{lot.auction_house_name}</Text>
                            </TouchableOpacity>
                        </View>

                        {lot.auction_venue || lot.auction_location ? (
                            <View style={styles.infoRow}>
                                <Text style={styles.infoLabel}>Venue / location</Text>
                                <Text style={styles.infoValue}>
                                    {lot.auction_venue ||
                                        [lot.auction_house_name, lot.auction_location]
                                            .filter(Boolean)
                                            .join(' ')}
                                </Text>
                            </View>
                        ) : null}

                        {lot.auction_type ? (
                            <View style={styles.infoRow}>
                                <Text style={styles.infoLabel}>Auction type</Text>
                                <Text style={styles.infoValue}>
                                    {lot.auction_type === 'timed'
                                        ? 'Timed Online Auction'
                                        : 'Live Webcast Auction'}
                                </Text>
                            </View>
                        ) : null}

                        {auctionExplanation ? (
                            <Text style={styles.helperText}>{auctionExplanation}</Text>
                        ) : null}
                    </View>
                </View>

                <View style={styles.card}>
                    <View style={styles.watchHeader}>
                        <View style={styles.watchTextBlock}>
                            <View style={styles.watchTitleRow}>
                                <BookmarkSimple
                                    size={18}
                                    color={isWatched ? colors.primary : colors.textPrimary}
                                    weight={isWatched ? 'fill' : 'regular'}
                                />
                                <Text style={styles.watchTitle}>Watch this lot</Text>
                            </View>
                            <Text style={styles.watchSubtitle}>Get notified before auction starts</Text>
                        </View>

                        <Switch
                            value={isWatched}
                            onValueChange={setIsWatched}
                            trackColor={{ false: '#D8D2C9', true: '#FFB07A' }}
                            thumbColor={isWatched ? colors.primary : colors.surface}
                            ios_backgroundColor="#D8D2C9"
                        />
                    </View>

                    {isWatched ? (
                        <Text style={styles.watchConfirmation}>
                            We will remind you 24 hours before this auction
                        </Text>
                    ) : null}
                </View>

                <View style={styles.card}>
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

                {similarLots.length > 0 ? (
                    <View style={styles.card}>
                        <Text style={styles.similarHeading}>Similar lots</Text>

                        <ScrollView
                            horizontal
                            showsHorizontalScrollIndicator={false}
                            contentContainerStyle={styles.similarList}
                        >
                            {similarLots.map((item) => {
                                const similarDate = getAuctionDateTime(item);

                                return (
                                    <TouchableOpacity
                                        key={item.id}
                                        style={styles.similarCard}
                                        activeOpacity={0.9}
                                        onPress={() => router.push(`/auction/${item.id}`)}
                                    >
                                        {item.photo_urls?.[0] ? (
                                            <Image
                                                source={{ uri: item.photo_urls[0] }}
                                                style={styles.similarPhoto}
                                                resizeMode="cover"
                                            />
                                        ) : (
                                            <View style={[styles.similarPhoto, styles.similarPlaceholder]}>
                                                <Text style={styles.similarPlaceholderText}>No photo</Text>
                                            </View>
                                        )}

                                        <View style={styles.similarBody}>
                                            <Text style={styles.similarTitle} numberOfLines={2}>
                                                {formatLotTitle(item)}
                                            </Text>

                                            {similarDate ? (
                                                <View style={styles.similarBadge}>
                                                    <Text style={styles.similarBadgeText}>
                                                        {formatShortDate(similarDate)}
                                                    </Text>
                                                </View>
                                            ) : (
                                                <View style={styles.similarBadgeMuted}>
                                                    <Text style={styles.similarBadgeMutedText}>Date TBC</Text>
                                                </View>
                                            )}

                                            <Text style={styles.similarMeta} numberOfLines={1}>
                                                {item.auction_house_name}
                                            </Text>
                                        </View>
                                    </TouchableOpacity>
                                );
                            })}
                        </ScrollView>
                    </View>
                ) : null}

                <TouchableOpacity style={styles.reportButton}>
                    <Text style={styles.reportText}>Report this lot</Text>
                </TouchableOpacity>
            </ScrollView>

            <View
                style={[
                    styles.bottomBar,
                    {
                        paddingBottom: Math.max(insets.bottom, 12),
                    },
                ]}
            >
                <Animated.View style={{ transform: [{ scale: pulse }] }}>
                    <TouchableOpacity
                        style={[
                            styles.bidButton,
                            countdown.urgent && styles.bidButtonUrgent,
                        ]}
                        activeOpacity={0.9}
                        onPress={() => Linking.openURL(lot.source_url)}
                    >
                        {countdown.urgent ? (
                            <WarningCircle size={18} color={colors.textInverse} weight="fill" />
                        ) : null}
                        <Text style={styles.bidButtonText}>Register and Bid</Text>
                        <ArrowUpRight size={18} color={colors.textInverse} weight="bold" />
                    </TouchableOpacity>
                </Animated.View>
            </View>

            {showStickyHeader ? (
                <View style={[styles.stickyHeader, { paddingTop: insets.top + spacing.sm }]}>
                    <TouchableOpacity
                        style={styles.stickyBackButton}
                        onPress={() => router.back()}
                        accessibilityRole="button"
                        accessibilityLabel="Go back"
                    >
                        <ArrowLeft size={18} color={colors.textPrimary} weight="bold" />
                    </TouchableOpacity>
                    <View style={styles.stickyHeaderCopy}>
                        <Text style={styles.stickyHeaderTitle} numberOfLines={1}>
                            {formatLotTitle(lot)}
                        </Text>
                        <Text style={styles.stickyHeaderMeta} numberOfLines={1}>
                            {lot.auction_house_name}
                        </Text>
                    </View>
                </View>
            ) : null}

            <FullscreenGallery
                visible={galleryVisible}
                photos={photos}
                initialIndex={galleryIndex}
                onClose={() => setGalleryVisible(false)}
            />
        </View>
    );
}

const styles = StyleSheet.create({
    screen: {
        flex: 1,
        backgroundColor: colors.background,
    },
    scroll: {
        flex: 1,
    },
    scrollContent: {
        paddingBottom: spacing['4xl'],
    },
    loadingContainer: {
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: colors.background,
    },
    errorText: {
        ...typography.bodySemiBold,
        fontSize: fontSize.base,
        color: colors.textPrimary,
    },
    photoSection: {
        width: '100%',
        backgroundColor: colors.surfaceMuted,
        position: 'relative',
    },
    photo: {
        width: 390,
        height: '100%',
    },
    photoPlaceholder: {
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: '#DDD5CB',
    },
    placeholderLogo: {
        width: 128,
        height: 42,
        opacity: 0.12,
        marginBottom: spacing.base,
    },
    placeholderText: {
        ...typography.body,
        fontSize: fontSize.sm,
        color: colors.textSecondary,
    },
    floatingButton: {
        position: 'absolute',
        width: 40,
        height: 40,
        borderRadius: borderRadius.full,
        backgroundColor: 'rgba(255,255,255,0.96)',
        alignItems: 'center',
        justifyContent: 'center',
        ...shadows.base,
    },
    photoCounter: {
        position: 'absolute',
        right: spacing.base,
        bottom: spacing.base,
        paddingHorizontal: spacing.md,
        paddingVertical: spacing.xs,
        borderRadius: borderRadius.full,
        backgroundColor: 'rgba(17,17,17,0.72)',
    },
    photoCounterText: {
        ...typography.bodySemiBold,
        fontSize: fontSize.xs,
        color: colors.textInverse,
    },
    countdownBanner: {
        minHeight: 56,
        paddingHorizontal: spacing.base,
        paddingVertical: spacing.md,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: spacing.sm,
    },
    countdownText: {
        flex: 1,
        fontSize: fontSize.sm,
    },
    bannerBadge: {
        paddingHorizontal: spacing.sm,
        paddingVertical: 6,
        borderRadius: borderRadius.full,
        backgroundColor: 'rgba(255,255,255,0.92)',
    },
    bannerBadgeText: {
        ...typography.bodySemiBold,
        fontSize: 10,
        letterSpacing: 0.6,
    },
    card: {
        marginTop: spacing.base,
        marginHorizontal: spacing.base,
        padding: spacing.base,
        backgroundColor: colors.surface,
        borderRadius: 22,
        ...shadows.base,
    },
    lotNumber: {
        ...typography.body,
        fontSize: fontSize.sm,
        color: colors.textSecondary,
        marginBottom: spacing.xs,
    },
    title: {
        ...typography.heading,
        fontSize: 31,
        lineHeight: 34,
        color: colors.textPrimary,
    },
    auctionHouseRow: {
        flexDirection: 'row',
        alignItems: 'center',
        flexWrap: 'wrap',
        gap: 6,
        marginTop: spacing.md,
    },
    metaText: {
        ...typography.body,
        fontSize: fontSize.sm,
        color: colors.textSecondary,
    },
    statsRow: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: spacing.lg,
        marginTop: spacing.md,
    },
    statInline: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.xs,
    },
    statText: {
        ...typography.body,
        fontSize: fontSize.xs,
        color: colors.textTertiary,
    },
    divider: {
        height: 1,
        backgroundColor: colors.borderLight,
        marginVertical: spacing.base,
    },
    helperText: {
        ...typography.body,
        fontSize: fontSize.sm,
        color: colors.textSecondary,
        marginTop: spacing.sm,
        lineHeight: 20,
    },
    detailGrid: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        rowGap: spacing.base,
    },
    detailCell: {
        width: '50%',
        paddingRight: spacing.base,
    },
    detailLabel: {
        ...typography.bodySemiBold,
        fontSize: 10,
        letterSpacing: 1,
        color: colors.textSecondary,
        textTransform: 'uppercase',
        marginBottom: spacing.xs,
    },
    detailValue: {
        ...typography.bodyMedium,
        fontSize: fontSize.base,
        color: colors.textPrimary,
    },
    conditionDetailRow: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        rowGap: spacing.base,
    },
    conditionDetailCell: {
        width: '33.33%',
        paddingRight: spacing.base,
    },
    sectionGroup: {
        gap: spacing.md,
    },
    sectionTitle: {
        ...typography.heading,
        fontSize: fontSize.lg,
        color: colors.textPrimary,
    },
    damageDescription: {
        ...typography.body,
        fontSize: fontSize.sm,
        color: colors.textSecondary,
        lineHeight: 22,
    },
    infoRow: {
        gap: spacing.xs,
    },
    infoLabel: {
        ...typography.bodySemiBold,
        fontSize: 10,
        letterSpacing: 1,
        color: colors.textSecondary,
        textTransform: 'uppercase',
    },
    infoValue: {
        ...typography.body,
        fontSize: fontSize.base,
        color: colors.textPrimary,
        lineHeight: 22,
    },
    infoLink: {
        ...typography.bodySemiBold,
        fontSize: fontSize.base,
        color: colors.primary,
    },
    watchHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: spacing.base,
    },
    watchTextBlock: {
        flex: 1,
    },
    watchTitleRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.sm,
        marginBottom: 2,
    },
    watchTitle: {
        ...typography.bodySemiBold,
        fontSize: fontSize.md,
        color: colors.textPrimary,
    },
    watchSubtitle: {
        ...typography.body,
        fontSize: fontSize.sm,
        color: colors.textSecondary,
    },
    watchConfirmation: {
        ...typography.bodyMedium,
        fontSize: fontSize.sm,
        color: colors.success,
        marginTop: spacing.md,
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
    similarHeading: {
        ...typography.heading,
        fontSize: fontSize.lg,
        color: colors.textPrimary,
        marginBottom: spacing.md,
    },
    similarList: {
        gap: spacing.md,
        paddingRight: spacing.xs,
    },
    similarCard: {
        width: 180,
        borderRadius: 18,
        overflow: 'hidden',
        backgroundColor: '#F9F6F1',
        borderWidth: 1,
        borderColor: colors.borderLight,
    },
    similarPhoto: {
        width: '100%',
        height: 106,
    },
    similarPlaceholder: {
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: colors.surfaceMuted,
    },
    similarPlaceholderText: {
        ...typography.body,
        fontSize: fontSize.xs,
        color: colors.textSecondary,
    },
    similarBody: {
        padding: spacing.md,
    },
    similarTitle: {
        ...typography.bodySemiBold,
        fontSize: fontSize.sm,
        lineHeight: 18,
        color: colors.textPrimary,
        minHeight: 36,
    },
    similarBadge: {
        alignSelf: 'flex-start',
        marginTop: spacing.sm,
        marginBottom: spacing.xs,
        paddingHorizontal: spacing.sm,
        paddingVertical: 5,
        borderRadius: borderRadius.full,
        backgroundColor: colors.primaryLight,
    },
    similarBadgeText: {
        ...typography.bodySemiBold,
        fontSize: 10,
        color: colors.primary,
    },
    similarBadgeMuted: {
        alignSelf: 'flex-start',
        marginTop: spacing.sm,
        marginBottom: spacing.xs,
        paddingHorizontal: spacing.sm,
        paddingVertical: 5,
        borderRadius: borderRadius.full,
        backgroundColor: '#ECE7E1',
    },
    similarBadgeMutedText: {
        ...typography.bodySemiBold,
        fontSize: 10,
        color: colors.textSecondary,
    },
    similarMeta: {
        ...typography.body,
        fontSize: fontSize.xs,
        color: colors.textSecondary,
    },
    reportButton: {
        alignItems: 'center',
        paddingTop: spacing.sm,
    },
    reportText: {
        ...typography.body,
        fontSize: fontSize.sm,
        color: colors.textSecondary,
        textDecorationLine: 'underline',
    },
    bottomBar: {
        position: 'absolute',
        left: 0,
        right: 0,
        bottom: 0,
        backgroundColor: colors.surface,
        borderTopWidth: 1,
        borderTopColor: colors.borderLight,
        paddingTop: spacing.base,
        paddingHorizontal: spacing.base,
    },
    bidButton: {
        minHeight: 56,
        borderRadius: 18,
        backgroundColor: colors.primary,
        alignItems: 'center',
        justifyContent: 'center',
        flexDirection: 'row',
        gap: spacing.sm,
        ...shadows.md,
    },
    bidButtonUrgent: {
        shadowColor: colors.primary,
        shadowOpacity: 0.24,
        shadowRadius: 16,
        elevation: 6,
    },
    bidButtonText: {
        ...typography.bodySemiBold,
        fontSize: fontSize.md,
        color: colors.textInverse,
    },
    stickyHeader: {
        position: 'absolute',
        top: 0,
        left: 0,
        right: 0,
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.md,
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
        fontSize: fontSize.base,
        color: colors.textPrimary,
    },
    stickyHeaderMeta: {
        ...typography.body,
        fontSize: fontSize.sm,
        color: colors.primary,
    },
});
