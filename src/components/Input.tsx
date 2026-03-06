import React, { useState } from 'react';
import {
    View,
    TextInput,
    Text,
    StyleSheet,
    ViewStyle,
    TextInputProps,
} from 'react-native';
import { colors, typography, fontSize, borderRadius, spacing } from '../theme';

interface InputProps extends TextInputProps {
    label?: string;
    error?: string;
    containerStyle?: ViewStyle;
}

export default function Input({
    label,
    error,
    containerStyle,
    style,
    ...props
}: InputProps) {
    const [isFocused, setIsFocused] = useState(false);

    return (
        <View style={[styles.container, containerStyle]}>
            {label && <Text style={styles.label}>{label}</Text>}
            <TextInput
                style={[
                    styles.input,
                    isFocused && styles.inputFocused,
                    error && styles.inputError,
                    style,
                ]}
                placeholderTextColor={colors.textTertiary}
                onFocus={() => setIsFocused(true)}
                onBlur={() => setIsFocused(false)}
                {...props}
            />
            {error && <Text style={styles.errorText}>{error}</Text>}
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        marginBottom: spacing.base,
    },
    label: {
        ...typography.bodyMedium,
        fontSize: fontSize.sm,
        color: colors.textSecondary,
        marginBottom: spacing.xs,
        textTransform: 'uppercase',
        letterSpacing: 0.5,
    },
    input: {
        ...typography.body,
        fontSize: fontSize.base,
        color: colors.textPrimary,
        backgroundColor: colors.surfaceMuted,
        borderWidth: 1.5,
        borderColor: 'transparent',
        borderRadius: borderRadius.md,
        paddingHorizontal: spacing.base,
        paddingVertical: spacing.md,
        height: 52,
    },
    inputFocused: {
        borderColor: colors.primary,
        backgroundColor: colors.surface,
    },
    inputError: {
        borderColor: colors.danger,
    },
    errorText: {
        ...typography.body,
        fontSize: fontSize.xs,
        color: colors.danger,
        marginTop: spacing.xs,
    },
});
