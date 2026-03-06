import React from 'react';
import {
    TouchableOpacity,
    Text,
    StyleSheet,
    ViewStyle,
    TextStyle,
    ActivityIndicator,
} from 'react-native';
import { colors, typography, fontSize, borderRadius, spacing } from '../theme';

interface ButtonProps {
    title: string;
    onPress: () => void;
    variant?: 'primary' | 'secondary' | 'outline' | 'ghost';
    size?: 'sm' | 'md' | 'lg';
    disabled?: boolean;
    loading?: boolean;
    style?: ViewStyle;
    textStyle?: TextStyle;
    fullWidth?: boolean;
}

export default function Button({
    title,
    onPress,
    variant = 'primary',
    size = 'md',
    disabled = false,
    loading = false,
    style,
    textStyle,
    fullWidth = false,
}: ButtonProps) {
    const buttonStyles = [
        styles.base,
        styles[variant],
        styles[`size_${size}`],
        fullWidth && styles.fullWidth,
        disabled && styles.disabled,
        style,
    ];

    const textStyles = [
        styles.text,
        styles[`text_${variant}`],
        styles[`textSize_${size}`],
        disabled && styles.textDisabled,
        textStyle,
    ];

    return (
        <TouchableOpacity
            style={buttonStyles}
            onPress={onPress}
            disabled={disabled || loading}
            activeOpacity={0.7}
        >
            {loading ? (
                <ActivityIndicator
                    color={variant === 'primary' ? colors.textInverse : colors.primary}
                    size="small"
                />
            ) : (
                <Text style={textStyles}>{title}</Text>
            )}
        </TouchableOpacity>
    );
}

const styles = StyleSheet.create({
    base: {
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: borderRadius.md,
    },
    fullWidth: {
        width: '100%',
    },

    // Variants
    primary: {
        backgroundColor: colors.primary,
    },
    secondary: {
        backgroundColor: colors.surfaceMuted,
    },
    outline: {
        backgroundColor: 'transparent',
        borderWidth: 1.5,
        borderColor: colors.border,
    },
    ghost: {
        backgroundColor: 'transparent',
    },

    // Sizes
    size_sm: {
        height: 36,
        paddingHorizontal: spacing.md,
    },
    size_md: {
        height: 48,
        paddingHorizontal: spacing.lg,
    },
    size_lg: {
        height: 56,
        paddingHorizontal: spacing.xl,
    },

    // Text
    text: {
        ...typography.bodySemiBold,
    },
    text_primary: {
        color: colors.textInverse,
        fontSize: fontSize.base,
    },
    text_secondary: {
        color: colors.textPrimary,
        fontSize: fontSize.base,
    },
    text_outline: {
        color: colors.textPrimary,
        fontSize: fontSize.base,
    },
    text_ghost: {
        color: colors.primary,
        fontSize: fontSize.base,
    },

    textSize_sm: {
        fontSize: fontSize.sm,
    },
    textSize_md: {
        fontSize: fontSize.base,
    },
    textSize_lg: {
        fontSize: fontSize.md,
    },

    // States
    disabled: {
        opacity: 0.5,
    },
    textDisabled: {
        opacity: 0.7,
    },
});
