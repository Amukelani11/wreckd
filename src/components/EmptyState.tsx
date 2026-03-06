import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { CarProfile } from 'phosphor-react-native';
import { colors, typography, fontSize, spacing } from '../theme';

interface EmptyStateProps {
    icon?: React.ReactNode;
    title: string;
    description?: string;
}

export default function EmptyState({ icon, title, description }: EmptyStateProps) {
    return (
        <View style={styles.container}>
            <View style={styles.icon}>
                {icon || <CarProfile size={56} weight="duotone" color={colors.primary} />}
            </View>
            <Text style={styles.title}>{title}</Text>
            {description && <Text style={styles.description}>{description}</Text>}
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        paddingHorizontal: spacing['2xl'],
        paddingVertical: spacing['4xl'],
    },
    icon: {
        marginBottom: spacing.lg,
        alignItems: 'center',
        justifyContent: 'center',
    },
    title: {
        ...typography.heading,
        fontSize: fontSize.lg,
        color: colors.textPrimary,
        textAlign: 'center',
        marginBottom: spacing.sm,
    },
    description: {
        ...typography.body,
        fontSize: fontSize.base,
        color: colors.textSecondary,
        textAlign: 'center',
        lineHeight: 22,
    },
});
