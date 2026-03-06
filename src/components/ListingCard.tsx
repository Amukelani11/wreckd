import React from 'react';
import {
    View,
    Text,
    Image,
    TouchableOpacity,
    StyleSheet,
    Dimensions,
} from 'react-native';
import { Heart, CarProfile } from 'phosphor-react-native';
import { router } from 'expo-router';
import { colors, typography, fontSize, borderRadius, spacing, shadows } from '../theme';
import { Listing, DamageType } from '../types';

const { width } = Dimensions.get('window');
const CARD_WIDTH = (width - spacing.base * 3) / 2;
const CARD_IMAGE_HEIGHT = CARD_WIDTH * 0.82;

const damageAccentColors: Record<DamageType, string> = {
    accident: '#DC2626',
    flood: '#2563EB',
    fire: '#D97706',
    hail: '#4F46E5',
    mechanical: '#EA580C',
    stripped: '#7C3AED',
    project: '#059669',
};

interface ListingCardProps {
    listing: Listing;
    onSave?: (id: string) => void;
    isSaved?: boolean;
}

function formatPrice(price: number): string {
    return 'R ' + price.toLocaleString('en-ZA');
}

function timeAgo(dateStr: string): string {
    const now = new Date();
    const date = new Date(dateStr);
    const diffMs = now.getTime() - date.getTime();
    const days = Math.floor(diffMs / (1000 * 60 * 60 * 24));
    if (days === 0) return 'Today';
    if (days === 1) return '1 day ago';
    if (days < 7) return `${days} days ago`;
    if (days < 30) {
        const weeks = Math.floor(days / 7);
        return `${weeks} ${weeks === 1 ? 'week' : 'weeks'} ago`;
    }
    const months = Math.floor(days / 30);
    return `${months} ${months === 1 ? 'month' : 'months'} ago`;
}

export default function ListingCard({ listing, onSave, isSaved }: ListingCardProps) {
    const photo = listing.photos?.[0]?.url;
    const accentColor = damageAccentColors[listing.damage_type];

    return (
        <TouchableOpacity
            style={styles.card}
            activeOpacity={0.85}
            onPress={() => router.push(`/listing/${listing.id}`)}
        >
            <View style={styles.imageContainer}>
                {photo ? (
                    <Image source={{ uri: photo }} style={styles.image} resizeMode="cover" />
                ) : (
                    <View style={styles.imagePlaceholder}>
                        <CarProfile size={30} color={colors.textTertiary} weight="duotone" />
                    </View>
                )}

                <TouchableOpacity
                    style={styles.saveButton}
                    onPress={() => onSave?.(listing.id)}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                >
                    <Heart
                        size={16}
                        color={isSaved ? colors.danger : colors.textSecondary}
                        weight={isSaved ? 'fill' : 'regular'}
                    />
                </TouchableOpacity>

                <View style={styles.damageBadge}>
                    <View style={[styles.damageDot, { backgroundColor: accentColor }]} />
                    <Text style={styles.damageBadgeText}>{listing.damage_type}</Text>
                </View>
            </View>

            <View style={styles.details}>
                <Text style={styles.title} numberOfLines={1}>
                    {listing.year} {listing.make} {listing.model}
                </Text>

                <Text style={styles.price}>{formatPrice(listing.price)}</Text>

                <Text style={styles.timeAgo}>{timeAgo(listing.created_at)}</Text>
            </View>
        </TouchableOpacity>
    );
}

const styles = StyleSheet.create({
    card: {
        width: CARD_WIDTH,
        backgroundColor: colors.surface,
        borderRadius: borderRadius.md,
        overflow: 'hidden',
        marginBottom: spacing.md,
        ...shadows.base,
    },
    imageContainer: {
        width: '100%',
        height: CARD_IMAGE_HEIGHT,
        backgroundColor: colors.surfaceMuted,
        position: 'relative',
    },
    image: {
        width: '100%',
        height: '100%',
    },
    imagePlaceholder: {
        width: '100%',
        height: '100%',
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: colors.surfaceMuted,
    },
    saveButton: {
        position: 'absolute',
        top: spacing.sm,
        right: spacing.sm,
        width: 32,
        height: 32,
        borderRadius: 16,
        backgroundColor: 'rgba(255,255,255,0.94)',
        alignItems: 'center',
        justifyContent: 'center',
    },
    details: {
        paddingHorizontal: spacing.md,
        paddingTop: spacing.sm,
        paddingBottom: spacing.md,
        gap: 2,
    },
    title: {
        ...typography.heading,
        fontSize: fontSize.base,
        color: colors.textPrimary,
        lineHeight: 20,
    },
    price: {
        ...typography.heading,
        fontSize: fontSize.md,
        color: colors.primary,
        lineHeight: 22,
    },
    timeAgo: {
        ...typography.body,
        fontSize: fontSize.xs,
        color: colors.textTertiary,
    },
    damageBadge: {
        position: 'absolute',
        left: spacing.sm,
        bottom: spacing.sm,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        paddingHorizontal: spacing.sm,
        paddingVertical: 6,
        borderRadius: 10,
        backgroundColor: 'rgba(26, 26, 24, 0.72)',
    },
    damageDot: {
        width: 7,
        height: 7,
        borderRadius: 4,
    },
    damageBadgeText: {
        ...typography.bodySemiBold,
        fontSize: fontSize.xs,
        color: colors.textInverse,
        textTransform: 'capitalize',
    },
});
