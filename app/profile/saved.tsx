import React, { useEffect, useState } from 'react';
import {
    View,
    Text,
    FlatList,
    StyleSheet,
    SafeAreaView,
    TouchableOpacity,
} from 'react-native';
import { router } from 'expo-router';
import { ArrowLeft, Heart } from 'phosphor-react-native';
import { colors, typography, fontSize, spacing } from '../../src/theme';
import { supabase } from '../../src/lib/supabase';
import { useAuth } from '../../src/contexts/AuthContext';
import { Listing } from '../../src/types';
import ListingCard from '../../src/components/ListingCard';
import EmptyState from '../../src/components/EmptyState';

export default function SavedScreen() {
    const { user } = useAuth();
    const [listings, setListings] = useState<Listing[]>([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        if (user) fetchSaved();
    }, [user]);

    const fetchSaved = async () => {
        const { data } = await supabase
            .from('saved_listings')
            .select(`
        listing_id,
        listing:listings(
          *,
          photos:listing_photos(id, url, position)
        )
      `)
            .eq('user_id', user!.id)
            .order('created_at', { ascending: false });

        if (data) {
            setListings(
                data
                    .map((s: any) => s.listing)
                    .filter(Boolean)
                    .map((l: any) => ({
                        ...l,
                        photos: l.photos?.sort((a: any, b: any) => a.position - b.position),
                    }))
            );
        }
        setLoading(false);
    };

    const handleUnsave = async (listingId: string) => {
        await supabase
            .from('saved_listings')
            .delete()
            .eq('user_id', user!.id)
            .eq('listing_id', listingId);
        setListings((prev) => prev.filter((l) => l.id !== listingId));
    };

    return (
        <SafeAreaView style={styles.container}>
            <View style={styles.header}>
                <TouchableOpacity style={styles.backButton} onPress={() => router.back()}>
                    <ArrowLeft size={16} color={colors.textSecondary} weight="bold" />
                    <Text style={styles.backText}>Back</Text>
                </TouchableOpacity>
                <Text style={styles.headerTitle}>Saved Cars</Text>
            </View>

            <FlatList
                data={listings}
                numColumns={2}
                columnWrapperStyle={styles.row}
                renderItem={({ item }) => (
                    <ListingCard listing={item} onSave={handleUnsave} isSaved={true} />
                )}
                keyExtractor={(item) => item.id}
                contentContainerStyle={styles.listContent}
                ListEmptyComponent={
                    !loading ? (
                        <EmptyState
                            icon={<Heart size={56} color={colors.primary} weight="duotone" />}
                            title="No saved cars yet"
                            description="Start browsing and tap the heart icon to save cars you are interested in."
                        />
                    ) : null
                }
            />
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background },
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.md,
        padding: spacing.base,
        backgroundColor: colors.surface,
        borderBottomWidth: 1,
        borderBottomColor: colors.borderLight,
    },
    backButton: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.xs,
    },
    backText: { ...typography.bodyMedium, fontSize: fontSize.base, color: colors.textSecondary },
    headerTitle: { ...typography.heading, fontSize: fontSize.xl, color: colors.textPrimary },
    row: { paddingHorizontal: spacing.base, justifyContent: 'space-between' },
    listContent: { paddingTop: spacing.md, paddingBottom: spacing['4xl'] },
});
