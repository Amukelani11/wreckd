import React, { useState } from 'react';
import {
    View,
    Text,
    TouchableOpacity,
    StyleSheet,
    Dimensions,
} from 'react-native';
import { router } from 'expo-router';
import { MagnifyingGlass, Hammer, Camera } from 'phosphor-react-native';
import { colors, typography, fontSize, spacing, borderRadius } from '../src/theme';
import Button from '../src/components/Button';

const { width } = Dimensions.get('window');

const slides = [
    {
        icon: MagnifyingGlass,
        title: 'Find damaged and salvage\ncars across SA',
        description:
            'Browse hundreds of damaged, salvage, and project cars from private sellers across all 9 provinces.',
    },
    {
        icon: Hammer,
        title: 'Browse upcoming salvage\nauctions in one place',
        description:
            'We aggregate salvage auctions from across South Africa so you never miss a deal.',
    },
    {
        icon: Camera,
        title: 'List your car\nin minutes',
        description:
            'Snap some photos, describe the damage, set your price. Your listing goes live instantly.',
    },
];

export default function OnboardingScreen() {
    const [currentSlide, setCurrentSlide] = useState(0);

    const slide = slides[currentSlide];
    const isLast = currentSlide === slides.length - 1;
    const Icon = slide.icon;

    const handleNext = () => {
        if (isLast) {
            router.replace('/(tabs)');
        } else {
            setCurrentSlide(currentSlide + 1);
        }
    };

    return (
        <View style={styles.container}>
            <TouchableOpacity
                style={styles.skipButton}
                onPress={() => router.replace('/(tabs)')}
            >
                <Text style={styles.skipText}>Skip</Text>
            </TouchableOpacity>

            <View style={styles.slideContent}>
                <View style={styles.iconWrap}>
                    <Icon size={54} weight="duotone" color={colors.primary} />
                </View>
                <Text style={styles.title}>{slide.title}</Text>
                <Text style={styles.description}>{slide.description}</Text>
            </View>

            <View style={styles.footer}>
                <View style={styles.dots}>
                    {slides.map((_, i) => (
                        <View
                            key={i}
                            style={[styles.dot, i === currentSlide && styles.dotActive]}
                        />
                    ))}
                </View>

                <Button
                    title={isLast ? 'Get Started' : 'Next'}
                    onPress={handleNext}
                    size="lg"
                    fullWidth
                />
            </View>
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: colors.background,
        paddingHorizontal: spacing.xl,
        paddingTop: 60,
        paddingBottom: 40,
    },
    skipButton: {
        alignSelf: 'flex-end',
    },
    skipText: {
        ...typography.bodyMedium,
        fontSize: fontSize.base,
        color: colors.textTertiary,
    },
    slideContent: {
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        paddingHorizontal: spacing.base,
    },
    iconWrap: {
        width: 110,
        height: 110,
        borderRadius: borderRadius.full,
        backgroundColor: colors.primaryLight,
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: spacing['2xl'],
    },
    title: {
        ...typography.heading,
        fontSize: fontSize['2xl'],
        color: colors.textPrimary,
        textAlign: 'center',
        lineHeight: 36,
        marginBottom: spacing.base,
    },
    description: {
        ...typography.body,
        fontSize: fontSize.base,
        color: colors.textSecondary,
        textAlign: 'center',
        lineHeight: 24,
        maxWidth: 300,
    },
    footer: {
        gap: spacing.xl,
    },
    dots: {
        flexDirection: 'row',
        justifyContent: 'center',
        gap: spacing.sm,
    },
    dot: {
        width: 8,
        height: 8,
        borderRadius: 4,
        backgroundColor: colors.border,
    },
    dotActive: {
        width: 24,
        backgroundColor: colors.primary,
    },
});
