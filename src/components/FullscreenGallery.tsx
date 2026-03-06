import React, { useEffect, useRef, useState } from 'react';
import {
    FlatList,
    Image,
    Modal,
    StyleSheet,
    Text,
    TouchableOpacity,
    useWindowDimensions,
    View,
} from 'react-native';
import { X } from 'phosphor-react-native';
import { borderRadius, colors, fontSize, spacing, typography } from '../theme';

type FullscreenGalleryProps = {
    visible: boolean;
    photos: string[];
    initialIndex?: number;
    onClose: () => void;
};

export default function FullscreenGallery({
    visible,
    photos,
    initialIndex = 0,
    onClose,
}: FullscreenGalleryProps) {
    const { width, height } = useWindowDimensions();
    const listRef = useRef<FlatList<string>>(null);
    const [activeIndex, setActiveIndex] = useState(initialIndex);

    useEffect(() => {
        if (!visible) return;

        const nextIndex = Math.max(0, Math.min(initialIndex, Math.max(photos.length - 1, 0)));
        setActiveIndex(nextIndex);

        requestAnimationFrame(() => {
            listRef.current?.scrollToOffset({
                offset: nextIndex * width,
                animated: false,
            });
        });
    }, [initialIndex, photos.length, visible, width]);

    if (!photos.length) return null;

    return (
        <Modal visible={visible} animationType="fade" transparent={false} onRequestClose={onClose}>
            <View style={styles.overlay}>
                <FlatList
                    ref={listRef}
                    data={photos}
                    horizontal
                    pagingEnabled
                    showsHorizontalScrollIndicator={false}
                    keyExtractor={(item, index) => `${item}-${index}`}
                    getItemLayout={(_, index) => ({
                        length: width,
                        offset: width * index,
                        index,
                    })}
                    onMomentumScrollEnd={(event) => {
                        const nextIndex = Math.round(
                            event.nativeEvent.contentOffset.x / event.nativeEvent.layoutMeasurement.width
                        );
                        setActiveIndex(nextIndex);
                    }}
                    renderItem={({ item }) => (
                        <View style={[styles.slide, { width, height }]}>
                            <Image source={{ uri: item }} style={styles.image} resizeMode="contain" />
                        </View>
                    )}
                />

                <View style={styles.topBar}>
                    <TouchableOpacity
                        style={styles.closeButton}
                        onPress={onClose}
                        accessibilityRole="button"
                        accessibilityLabel="Close photo gallery"
                    >
                        <X size={22} color={colors.textInverse} weight="bold" />
                    </TouchableOpacity>

                    <View style={styles.counter}>
                        <Text style={styles.counterText}>
                            {activeIndex + 1}/{photos.length}
                        </Text>
                    </View>
                </View>
            </View>
        </Modal>
    );
}

const styles = StyleSheet.create({
    overlay: {
        flex: 1,
        backgroundColor: '#000000',
    },
    slide: {
        alignItems: 'center',
        justifyContent: 'center',
    },
    image: {
        width: '100%',
        height: '100%',
    },
    topBar: {
        position: 'absolute',
        top: spacing.xl,
        left: spacing.base,
        right: spacing.base,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
    },
    closeButton: {
        width: 42,
        height: 42,
        borderRadius: borderRadius.full,
        backgroundColor: 'rgba(255,255,255,0.14)',
        alignItems: 'center',
        justifyContent: 'center',
    },
    counter: {
        minWidth: 58,
        paddingHorizontal: spacing.md,
        paddingVertical: spacing.sm,
        borderRadius: borderRadius.full,
        backgroundColor: 'rgba(255,255,255,0.14)',
        alignItems: 'center',
    },
    counterText: {
        ...typography.bodySemiBold,
        fontSize: fontSize.sm,
        color: colors.textInverse,
    },
});
