import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { colors, typography, fontSize, borderRadius, spacing } from '../theme';

interface AvatarProps {
    name: string;
    size?: number;
    imageUrl?: string | null;
}

export default function Avatar({ name, size = 44, imageUrl }: AvatarProps) {
    const initials = name
        .split(' ')
        .map((n) => n[0])
        .join('')
        .toUpperCase()
        .slice(0, 2);

    // Generate a consistent color from the name
    const hue = name.split('').reduce((acc, char) => acc + char.charCodeAt(0), 0) % 360;
    const bgColor = `hsl(${hue}, 35%, 88%)`;
    const textColor = `hsl(${hue}, 45%, 35%)`;

    return (
        <View
            style={[
                styles.container,
                {
                    width: size,
                    height: size,
                    borderRadius: size / 2,
                    backgroundColor: bgColor,
                },
            ]}
        >
            <Text
                style={[
                    styles.initials,
                    {
                        color: textColor,
                        fontSize: size * 0.38,
                    },
                ]}
            >
                {initials}
            </Text>
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        alignItems: 'center',
        justifyContent: 'center',
    },
    initials: {
        ...typography.headingMedium,
        letterSpacing: 0.5,
    },
});
