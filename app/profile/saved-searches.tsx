import React, { useEffect, useState } from 'react';
import {
    View,
    Text,
    FlatList,
    TouchableOpacity,
    Switch,
    StyleSheet,
    SafeAreaView,
} from 'react-native';
import { router } from 'expo-router';
import { ArrowLeft, MagnifyingGlass } from 'phosphor-react-native';
import { colors, typography, fontSize, spacing, borderRadius, shadows } from '../../src/theme';
import { supabase } from '../../src/lib/supabase';
import { useAuth } from '../../src/contexts/AuthContext';
import { SavedSearch } from '../../src/types';
import EmptyState from '../../src/components/EmptyState';

export default function SavedSearchesScreen() {
    const { user } = useAuth();
    const [searches, setSearches] = useState<SavedSearch[]>([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        if (user) fetchSearches();
    }, [user]);

    const fetchSearches = async () => {
        const { data } = await supabase
            .from('saved_searches')
            .select('*')
            .eq('user_id', user!.id)
            .order('created_at', { ascending: false });
        if (data) setSearches(data);
        setLoading(false);
    };

    const toggleNotifications = async (id: string, enabled: boolean) => {
        await supabase
            .from('saved_searches')
            .update({ notifications_enabled: enabled })
            .eq('id', id);
        setSearches((prev) =>
            prev.map((s) =>
                s.id === id ? { ...s, notifications_enabled: enabled } : s
            )
        );
    };

    const deleteSearch = async (id: string) => {
        await supabase.from('saved_searches').delete().eq('id', id);
        setSearches((prev) => prev.filter((s) => s.id !== id));
    };

    const formatCriteria = (criteria: any): string => {
        const parts: string[] = [];
        if (criteria.make) parts.push(criteria.make);
        if (criteria.model) parts.push(criteria.model);
        if (criteria.provinces?.length) parts.push(criteria.provinces.join(', '));
        if (criteria.priceMax) parts.push(`Under R${criteria.priceMax.toLocaleString()}`);
        if (criteria.damageTypes?.length) parts.push(criteria.damageTypes.join(', '));
        return parts.join(' · ') || 'All listings';
    };

    const renderItem = ({ item }: { item: SavedSearch }) => (
        <View style={styles.card}>
            <View style={styles.cardHeader}>
                <Text style={styles.criteria}>{formatCriteria(item.criteria)}</Text>
                <Switch
                    value={item.notifications_enabled}
                    onValueChange={(v) => toggleNotifications(item.id, v)}
                    trackColor={{ false: colors.border, true: colors.primaryMuted }}
                    thumbColor={item.notifications_enabled ? colors.primary : colors.surface}
                />
            </View>
            <TouchableOpacity onPress={() => deleteSearch(item.id)}>
                <Text style={styles.deleteText}>Delete search</Text>
            </TouchableOpacity>
        </View>
    );

    return (
        <SafeAreaView style={styles.container}>
            <View style={styles.header}>
                <TouchableOpacity style={styles.backButton} onPress={() => router.back()}>
                    <ArrowLeft size={16} color={colors.textSecondary} weight="bold" />
                    <Text style={styles.backText}>Back</Text>
                </TouchableOpacity>
                <Text style={styles.headerTitle}>Saved Searches</Text>
            </View>

            <FlatList
                data={searches}
                renderItem={renderItem}
                keyExtractor={(item) => item.id}
                contentContainerStyle={styles.listContent}
                ListEmptyComponent={
                    !loading ? (
                        <EmptyState
                            icon={<MagnifyingGlass size={56} color={colors.primary} weight="duotone" />}
                            title="No saved searches"
                            description="Save a search from the home screen to get notified about new listings that match."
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
        backgroundColor: colors.background,
    },
    backButton: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.xs,
    },
    backText: { ...typography.bodyMedium, fontSize: fontSize.base, color: colors.textSecondary },
    headerTitle: { ...typography.heading, fontSize: fontSize.xl, color: colors.textPrimary },
    listContent: { padding: spacing.base, paddingBottom: spacing['4xl'] },
    card: {
        backgroundColor: colors.surface,
        borderRadius: borderRadius.md,
        padding: spacing.base,
        marginBottom: spacing.md,
        ...shadows.sm,
    },
    cardHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: spacing.sm,
    },
    criteria: {
        ...typography.bodyMedium,
        fontSize: fontSize.base,
        color: colors.textPrimary,
        flex: 1,
        marginRight: spacing.md,
    },
    deleteText: {
        ...typography.body,
        fontSize: fontSize.sm,
        color: colors.danger,
    },
});
