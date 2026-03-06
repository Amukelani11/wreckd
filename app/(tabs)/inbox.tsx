import React, { useEffect, useState, useCallback } from 'react';
import {
    View,
    Text,
    FlatList,
    TouchableOpacity,
    Image,
    StyleSheet,
    SafeAreaView,
} from 'react-native';
import { router } from 'expo-router';
import { ChatCircleDots } from 'phosphor-react-native';
import { colors, typography, fontSize, spacing, borderRadius, shadows } from '../../src/theme';
import { supabase } from '../../src/lib/supabase';
import { useAuth } from '../../src/contexts/AuthContext';
import { Conversation } from '../../src/types';
import Avatar from '../../src/components/Avatar';
import EmptyState from '../../src/components/EmptyState';

type Tab = 'all' | 'buying' | 'selling';

export default function InboxScreen() {
    const { user } = useAuth();
    const [conversations, setConversations] = useState<Conversation[]>([]);
    const [loading, setLoading] = useState(true);
    const [tab, setTab] = useState<Tab>('all');

    const fetchConversations = useCallback(async () => {
        if (!user) return;

        let query = supabase
            .from('conversations')
            .select(`
        *,
        listing:listings(id, make, model, year, price, photos:listing_photos(url, position)),
        buyer:profiles!conversations_buyer_id_fkey(id, full_name, avatar_url),
        seller:profiles!conversations_seller_id_fkey(id, full_name, avatar_url)
      `)
            .order('created_at', { ascending: false });

        if (tab === 'buying') {
            query = query.eq('buyer_id', user.id);
        } else if (tab === 'selling') {
            query = query.eq('seller_id', user.id);
        } else {
            query = query.or(`buyer_id.eq.${user.id},seller_id.eq.${user.id}`);
        }

        const { data } = await query;
        if (data) setConversations(data as any);
        setLoading(false);
    }, [user, tab]);

    useEffect(() => {
        fetchConversations();
    }, [fetchConversations]);

    if (!user) {
        return (
            <SafeAreaView style={styles.container}>
                <EmptyState
                    icon={<ChatCircleDots size={56} color={colors.primary} weight="duotone" />}
                    title="Sign in to see messages"
                    description="Create an account to message sellers and track your conversations."
                />
            </SafeAreaView>
        );
    }

    const getOtherPerson = (convo: Conversation) => {
        return convo.buyer_id === user.id ? convo.seller : convo.buyer;
    };

    const formatTime = (dateStr: string) => {
        const date = new Date(dateStr);
        const now = new Date();
        const diffDays = Math.floor((now.getTime() - date.getTime()) / (1000 * 60 * 60 * 24));
        if (diffDays === 0) return date.toLocaleTimeString('en-ZA', { hour: '2-digit', minute: '2-digit' });
        if (diffDays === 1) return 'Yesterday';
        if (diffDays < 7) return date.toLocaleDateString('en-ZA', { weekday: 'short' });
        return date.toLocaleDateString('en-ZA', { day: 'numeric', month: 'short' });
    };

    const renderConversation = ({ item }: { item: Conversation }) => {
        const other = getOtherPerson(item);
        const listing = item.listing;
        const photo = listing?.photos?.sort((a: any, b: any) => a.position - b.position)?.[0]?.url;

        return (
            <TouchableOpacity
                style={styles.conversationCard}
                onPress={() => router.push(`/conversation/${item.id}`)}
                activeOpacity={0.7}
            >
                <Avatar name={other?.full_name || 'User'} size={48} />

                <View style={styles.convoContent}>
                    <View style={styles.convoHeader}>
                        <Text style={styles.convoName} numberOfLines={1}>
                            {other?.full_name || 'User'}
                        </Text>
                        <Text style={styles.convoTime}>{formatTime(item.created_at)}</Text>
                    </View>
                    <Text style={styles.convoListing} numberOfLines={1}>
                        {listing ? `${listing.year} ${listing.make} ${listing.model}` : 'Listing'}
                    </Text>
                </View>

                {photo && (
                    <Image source={{ uri: photo }} style={styles.convoThumb} resizeMode="cover" />
                )}
            </TouchableOpacity>
        );
    };

    return (
        <SafeAreaView style={styles.container}>
            <View style={styles.header}>
                <Text style={styles.headerTitle}>Inbox</Text>
            </View>

            <View style={styles.tabs}>
                {(['all', 'buying', 'selling'] as Tab[]).map((t) => (
                    <TouchableOpacity
                        key={t}
                        style={[styles.tab, tab === t && styles.tabActive]}
                        onPress={() => setTab(t)}
                    >
                        <Text style={[styles.tabText, tab === t && styles.tabTextActive]}>
                            {t.charAt(0).toUpperCase() + t.slice(1)}
                        </Text>
                    </TouchableOpacity>
                ))}
            </View>

            <FlatList
                data={conversations}
                renderItem={renderConversation}
                keyExtractor={(item) => item.id}
                contentContainerStyle={styles.listContent}
                ListEmptyComponent={
                    !loading ? (
                        <EmptyState
                            icon={<ChatCircleDots size={56} color={colors.primary} weight="duotone" />}
                            title="No messages yet"
                            description="Start a conversation by messaging a seller on a listing you are interested in."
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
        padding: spacing.lg,
        backgroundColor: colors.background,
    },
    headerTitle: {
        ...typography.heading,
        fontSize: fontSize['2xl'],
        color: colors.textPrimary,
    },
    tabs: {
        flexDirection: 'row',
        backgroundColor: colors.background,
        paddingHorizontal: spacing.base,
        gap: spacing.xs,
    },
    tab: {
        paddingVertical: spacing.md,
        paddingHorizontal: spacing.base,
        borderBottomWidth: 2,
        borderBottomColor: 'transparent',
    },
    tabActive: {
        borderBottomColor: colors.primary,
    },
    tabText: {
        ...typography.bodyMedium,
        fontSize: fontSize.sm,
        color: colors.textTertiary,
    },
    tabTextActive: {
        color: colors.primary,
    },
    listContent: {
        padding: spacing.base,
        paddingBottom: spacing['4xl'],
    },
    conversationCard: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.md,
        backgroundColor: colors.surface,
        padding: spacing.base,
        borderRadius: borderRadius.md,
        marginBottom: spacing.sm,
        ...shadows.sm,
    },
    convoContent: {
        flex: 1,
        gap: spacing.xs,
    },
    convoHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
    },
    convoName: {
        ...typography.bodySemiBold,
        fontSize: fontSize.base,
        color: colors.textPrimary,
        flex: 1,
    },
    convoTime: {
        ...typography.body,
        fontSize: fontSize.xs,
        color: colors.textTertiary,
    },
    convoListing: {
        ...typography.body,
        fontSize: fontSize.sm,
        color: colors.textSecondary,
    },
    convoThumb: {
        width: 48,
        height: 48,
        borderRadius: borderRadius.base,
    },
});
