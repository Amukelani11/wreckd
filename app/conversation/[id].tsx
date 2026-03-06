import React, { useEffect, useState, useRef } from 'react';
import {
    View,
    Text,
    TextInput,
    FlatList,
    TouchableOpacity,
    Image,
    StyleSheet,
    SafeAreaView,
    KeyboardAvoidingView,
    Platform,
} from 'react-native';
import { useLocalSearchParams, router } from 'expo-router';
import { ArrowLeft, PaperPlaneTilt, HandWaving } from 'phosphor-react-native';
import { colors, typography, fontSize, spacing, borderRadius } from '../../src/theme';
import { supabase } from '../../src/lib/supabase';
import { useAuth } from '../../src/contexts/AuthContext';
import { Message, Conversation } from '../../src/types';

const QUICK_REPLIES = [
    'Is this still available?',
    "What is your best price?",
    'Can I come view it?',
];

export default function ConversationScreen() {
    const { id } = useLocalSearchParams<{ id: string }>();
    const { user } = useAuth();
    const [messages, setMessages] = useState<Message[]>([]);
    const [conversation, setConversation] = useState<Conversation | null>(null);
    const [newMessage, setNewMessage] = useState('');
    const [sending, setSending] = useState(false);
    const flatListRef = useRef<FlatList>(null);

    useEffect(() => {
        fetchConversation();
        fetchMessages();
        const unsubscribe = subscribeToMessages();
        return unsubscribe;
    }, [id]);

    const fetchConversation = async () => {
        const { data } = await supabase
            .from('conversations')
            .select(`
        *,
        listing:listings(id, make, model, year, price, photos:listing_photos(url, position)),
        buyer:profiles!conversations_buyer_id_fkey(id, full_name),
        seller:profiles!conversations_seller_id_fkey(id, full_name)
      `)
            .eq('id', id)
            .single();
        if (data) setConversation(data as any);
    };

    const fetchMessages = async () => {
        const { data } = await supabase
            .from('messages')
            .select('*')
            .eq('conversation_id', id)
            .order('created_at', { ascending: true });
        if (data) setMessages(data);
    };

    const subscribeToMessages = () => {
        const channel = supabase
            .channel(`messages:${id}`)
            .on(
                'postgres_changes',
                {
                    event: 'INSERT',
                    schema: 'public',
                    table: 'messages',
                    filter: `conversation_id=eq.${id}`,
                },
                (payload) => {
                    setMessages((prev) => [...prev, payload.new as Message]);
                }
            )
            .subscribe();

        return () => {
            supabase.removeChannel(channel);
        };
    };

    const sendMessage = async (content: string) => {
        if (!content.trim() || !user) return;
        setSending(true);

        await supabase.from('messages').insert({
            conversation_id: id,
            sender_id: user.id,
            content: content.trim(),
        });

        setNewMessage('');
        setSending(false);
    };

    const formatTime = (dateStr: string) => {
        return new Date(dateStr).toLocaleTimeString('en-ZA', {
            hour: '2-digit',
            minute: '2-digit',
        });
    };

    const listing = conversation?.listing;
    const photo = listing?.photos?.sort((a: any, b: any) => a.position - b.position)?.[0]?.url;

    const renderMessage = ({ item }: { item: Message }) => {
        const isOwn = item.sender_id === user?.id;

        return (
            <View style={[styles.messageBubbleContainer, isOwn && styles.messageBubbleContainerOwn]}>
                <View style={[styles.messageBubble, isOwn ? styles.ownBubble : styles.otherBubble]}>
                    <Text style={[styles.messageText, isOwn && styles.ownMessageText]}>
                        {item.content}
                    </Text>
                    <Text style={[styles.messageTime, isOwn && styles.ownMessageTime]}>
                        {formatTime(item.created_at)}
                    </Text>
                </View>
            </View>
        );
    };

    return (
        <SafeAreaView style={styles.container}>
            <View style={styles.header}>
                <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
                    <ArrowLeft size={18} color={colors.textPrimary} weight="bold" />
                </TouchableOpacity>

                {listing && (
                    <TouchableOpacity
                        style={styles.listingHeader}
                        onPress={() => router.push(`/listing/${listing.id}`)}
                    >
                        {photo && (
                            <Image source={{ uri: photo }} style={styles.listingThumb} resizeMode="cover" />
                        )}
                        <View style={styles.listingInfo}>
                            <Text style={styles.listingTitle} numberOfLines={1}>
                                {listing.year} {listing.make} {listing.model}
                            </Text>
                            <Text style={styles.listingPrice}>
                                R {listing.price.toLocaleString('en-ZA')}
                            </Text>
                        </View>
                    </TouchableOpacity>
                )}
            </View>

            <KeyboardAvoidingView
                behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
                style={styles.flex}
                keyboardVerticalOffset={0}
            >
                <FlatList
                    ref={flatListRef}
                    data={messages}
                    renderItem={renderMessage}
                    keyExtractor={(item) => item.id}
                    contentContainerStyle={styles.messagesList}
                    onContentSizeChange={() => flatListRef.current?.scrollToEnd()}
                    ListEmptyComponent={
                        <View style={styles.emptyChat}>
                            <HandWaving size={26} color={colors.primary} weight="duotone" />
                            <Text style={styles.emptyChatText}>Start the conversation</Text>
                        </View>
                    }
                />

                {messages.length === 0 && (
                    <View style={styles.quickReplies}>
                        {QUICK_REPLIES.map((reply) => (
                            <TouchableOpacity
                                key={reply}
                                style={styles.quickReplyPill}
                                onPress={() => sendMessage(reply)}
                            >
                                <Text style={styles.quickReplyText}>{reply}</Text>
                            </TouchableOpacity>
                        ))}
                    </View>
                )}

                <View style={styles.inputBar}>
                    <TextInput
                        style={styles.textInput}
                        placeholder="Type a message..."
                        placeholderTextColor={colors.textTertiary}
                        value={newMessage}
                        onChangeText={setNewMessage}
                        multiline
                    />
                    <TouchableOpacity
                        style={[styles.sendButton, !newMessage.trim() && styles.sendButtonDisabled]}
                        onPress={() => sendMessage(newMessage)}
                        disabled={!newMessage.trim() || sending}
                    >
                        <PaperPlaneTilt size={18} color={colors.textInverse} weight="fill" />
                    </TouchableOpacity>
                </View>
            </KeyboardAvoidingView>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background },
    flex: { flex: 1 },
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.md,
        padding: spacing.base,
        backgroundColor: colors.background,
    },
    backButton: {
        width: 36,
        height: 36,
        borderRadius: 18,
        backgroundColor: colors.surfaceMuted,
        alignItems: 'center',
        justifyContent: 'center',
    },
    listingHeader: {
        flex: 1,
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.md,
    },
    listingThumb: {
        width: 44,
        height: 44,
        borderRadius: borderRadius.base,
    },
    listingInfo: { flex: 1 },
    listingTitle: {
        ...typography.bodySemiBold,
        fontSize: fontSize.sm,
        color: colors.textPrimary,
    },
    listingPrice: {
        ...typography.heading,
        fontSize: fontSize.sm,
        color: colors.primary,
    },
    messagesList: {
        padding: spacing.base,
        paddingBottom: spacing.lg,
    },
    messageBubbleContainer: {
        flexDirection: 'row',
        marginBottom: spacing.sm,
    },
    messageBubbleContainerOwn: {
        justifyContent: 'flex-end',
    },
    messageBubble: {
        maxWidth: '75%',
        padding: spacing.md,
        borderRadius: borderRadius.lg,
    },
    ownBubble: {
        backgroundColor: colors.primary,
        borderBottomRightRadius: spacing.xs,
    },
    otherBubble: {
        backgroundColor: colors.surfaceMuted,
        borderBottomLeftRadius: spacing.xs,
    },
    messageText: {
        ...typography.body,
        fontSize: fontSize.base,
        color: colors.textPrimary,
        lineHeight: 21,
    },
    ownMessageText: {
        color: colors.textInverse,
    },
    messageTime: {
        ...typography.body,
        fontSize: fontSize.xs,
        color: colors.textTertiary,
        marginTop: spacing.xs,
        alignSelf: 'flex-end',
    },
    ownMessageTime: {
        color: 'rgba(255,255,255,0.7)',
    },
    emptyChat: {
        alignItems: 'center',
        gap: spacing.sm,
        paddingVertical: spacing['4xl'],
    },
    emptyChatText: {
        ...typography.body,
        fontSize: fontSize.base,
        color: colors.textTertiary,
    },
    quickReplies: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: spacing.sm,
        paddingHorizontal: spacing.base,
        paddingBottom: spacing.sm,
    },
    quickReplyPill: {
        paddingHorizontal: spacing.md,
        paddingVertical: spacing.sm,
        borderRadius: borderRadius.full,
        backgroundColor: colors.primaryLight,
        borderWidth: 1,
        borderColor: colors.primaryMuted,
    },
    quickReplyText: {
        ...typography.bodyMedium,
        fontSize: fontSize.sm,
        color: colors.primary,
    },
    inputBar: {
        flexDirection: 'row',
        alignItems: 'flex-end',
        gap: spacing.sm,
        padding: spacing.base,
        backgroundColor: colors.background,
    },
    textInput: {
        flex: 1,
        ...typography.body,
        fontSize: fontSize.base,
        color: colors.textPrimary,
        backgroundColor: colors.surfaceMuted,
        borderRadius: borderRadius.lg,
        paddingHorizontal: spacing.base,
        paddingVertical: spacing.md,
        maxHeight: 100,
    },
    sendButton: {
        width: 44,
        height: 44,
        borderRadius: 22,
        backgroundColor: colors.primary,
        alignItems: 'center',
        justifyContent: 'center',
    },
    sendButtonDisabled: {
        opacity: 0.4,
    },
});
