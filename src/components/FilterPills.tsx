import React from 'react';
import {
    Text,
    ScrollView,
    TouchableOpacity,
    StyleSheet,
} from 'react-native';
import { colors, typography, fontSize, spacing } from '../theme';
import { DamageType, DAMAGE_TYPES } from '../types';

interface FilterPillsProps {
    selected: DamageType | 'all';
    onSelect: (type: DamageType | 'all') => void;
}

export default function FilterPills({ selected, onSelect }: FilterPillsProps) {
    const pills = [
        { label: 'All', value: 'all' as const },
        ...DAMAGE_TYPES,
    ];

    return (
        <ScrollView
            horizontal
            style={styles.scroll}
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.container}
        >
            {pills.map((pill) => {
                const isActive = selected === pill.value;
                return (
                    <TouchableOpacity
                        key={pill.value}
                        style={[styles.pill, isActive && styles.pillActive]}
                        onPress={() => onSelect(pill.value)}
                        activeOpacity={0.7}
                    >
                        <Text style={[styles.pillText, isActive && styles.pillTextActive]}>
                            {pill.label}
                        </Text>
                    </TouchableOpacity>
                );
            })}
        </ScrollView>
    );
}

const styles = StyleSheet.create({
    scroll: {
        flexGrow: 0,
    },
    container: {
        paddingHorizontal: spacing.base,
        paddingVertical: spacing.xs,
        gap: spacing.sm,
        alignItems: 'center',
    },
    pill: {
        height: 36,
        paddingHorizontal: spacing.base,
        borderRadius: 20,
        backgroundColor: colors.surface,
        borderWidth: 1.5,
        borderColor: colors.border,
        alignItems: 'center',
        justifyContent: 'center',
    },
    pillActive: {
        backgroundColor: colors.primary,
        borderColor: colors.primary,
    },
    pillText: {
        ...typography.bodyMedium,
        fontSize: fontSize.sm,
        color: colors.textSecondary,
    },
    pillTextActive: {
        color: colors.textInverse,
    },
});
