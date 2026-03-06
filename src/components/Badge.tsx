import React from 'react';
import { View, Text, StyleSheet, ViewStyle } from 'react-native';
import { colors, typography, fontSize, borderRadius, spacing } from '../theme';
import { DamageType, RepairComplexity } from '../types';

interface BadgeProps {
    label: string;
    variant?: 'default' | 'damage' | 'complexity' | 'province' | 'auction' | 'status';
    size?: 'sm' | 'md';
    style?: ViewStyle;
}

const damageColors: Record<string, string> = {
    accident: '#FEE2E2',
    flood: '#DBEAFE',
    fire: '#FEF3C7',
    hail: '#E0E7FF',
    mechanical: '#FDE8D8',
    stripped: '#F3E8FF',
    project: '#D1FAE5',
};

const damageTextColors: Record<string, string> = {
    accident: '#DC2626',
    flood: '#2563EB',
    fire: '#D97706',
    hail: '#4F46E5',
    mechanical: '#EA580C',
    stripped: '#7C3AED',
    project: '#059669',
};

const complexityColors: Record<string, string> = {
    cosmetic: '#ECFDF5',
    moderate: '#FFF3EB',
    major: '#EF4444',
    unknown: '#F0EFEB',
};

const complexityTextColors: Record<string, string> = {
    cosmetic: '#16A34A',
    moderate: '#C2410C',
    major: '#FFFFFF',
    unknown: '#7A7A72',
};

export default function Badge({ label, variant = 'default', size = 'sm', style }: BadgeProps) {
    const key = label.toLowerCase();

    const getBgColor = () => {
        if (variant === 'damage') return damageColors[key] || colors.surfaceMuted;
        if (variant === 'complexity') return complexityColors[key] || colors.surfaceMuted;
        if (variant === 'auction') return colors.primaryLight;
        if (variant === 'status') {
            if (key === 'active') return colors.successLight;
            if (key === 'sold') return colors.primaryLight;
            if (key === 'expired') return colors.dangerLight;
            return colors.surfaceMuted;
        }
        return colors.surfaceMuted;
    };

    const getTextColor = () => {
        if (variant === 'damage') return damageTextColors[key] || colors.textSecondary;
        if (variant === 'complexity') return complexityTextColors[key] || colors.textSecondary;
        if (variant === 'auction') return colors.primary;
        if (variant === 'status') {
            if (key === 'active') return colors.success;
            if (key === 'sold') return colors.primary;
            if (key === 'expired') return colors.danger;
            return colors.textSecondary;
        }
        return colors.textSecondary;
    };

    return (
        <View
            style={[
                styles.badge,
                size === 'md' && styles.badgeMd,
                { backgroundColor: getBgColor() },
                style,
            ]}
        >
            <Text
                style={[
                    styles.text,
                    size === 'md' && styles.textMd,
                    { color: getTextColor() },
                ]}
            >
                {label}
            </Text>
        </View>
    );
}

const styles = StyleSheet.create({
    badge: {
        paddingHorizontal: spacing.sm,
        paddingVertical: 3,
        borderRadius: borderRadius.full,
        alignSelf: 'flex-start',
    },
    badgeMd: {
        paddingHorizontal: spacing.md,
        paddingVertical: spacing.xs,
    },
    text: {
        ...typography.bodyMedium,
        fontSize: fontSize.xs,
        textTransform: 'capitalize',
    },
    textMd: {
        fontSize: fontSize.sm,
    },
});
