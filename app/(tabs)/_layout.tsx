import React, { useEffect, useState, type ReactNode } from 'react';
import { Tabs, usePathname } from 'expo-router';
import { View, Text, StyleSheet } from 'react-native';
import {
    House,
    Hammer,
    Plus,
    ClipboardText,
    ChatCircleDots,
    UserCircle,
} from 'phosphor-react-native';
import { colors, typography, fontSize, spacing, shadows } from '../../src/theme';
import { supabase } from '../../src/lib/supabase';
import { useAuth } from '../../src/contexts/AuthContext';

function TabIcon({
    name,
    label,
    focused,
    sellCount = 0,
}: {
    name: string;
    label: string;
    focused: boolean;
    sellCount?: number;
}) {
    const isSellButton = name === 'sell';

    if (isSellButton) {
        return (
            <View style={styles.sellButtonWrap}>
                <View style={styles.sellButton}>
                    {sellCount > 0 ? (
                        <>
                            <ClipboardText size={22} weight="fill" color={colors.textInverse} />
                            <View style={styles.sellBadge}>
                                <Text style={styles.sellBadgeText}>{sellCount > 9 ? '9+' : sellCount}</Text>
                            </View>
                        </>
                    ) : (
                        <Plus size={24} weight="bold" color={colors.textInverse} />
                    )}
                </View>
                <Text style={styles.sellLabel}>Sell</Text>
            </View>
        );
    }

    const iconColor = focused ? colors.primary : colors.textTertiary;
    const iconWeight = focused ? 'fill' : 'regular';

    const iconMap: Record<string, ReactNode> = {
        home: <House size={21} color={iconColor} weight={iconWeight as any} />,
        auctions: <Hammer size={21} color={iconColor} weight={iconWeight as any} />,
        inbox: <ChatCircleDots size={21} color={iconColor} weight={iconWeight as any} />,
        profile: <UserCircle size={21} color={iconColor} weight={iconWeight as any} />,
    };

    return (
        <View style={styles.tabIconContainer}>
            {iconMap[name]}
            <Text style={[styles.tabLabel, focused ? styles.tabLabelActive : styles.tabLabelInactive]}>
                {label}
            </Text>
        </View>
    );
}

export default function TabLayout() {
    const { user } = useAuth();
    const pathname = usePathname();
    const [sellCount, setSellCount] = useState(0);

    useEffect(() => {
        let isMounted = true;

        async function fetchActiveCount() {
            if (!user) {
                if (isMounted) setSellCount(0);
                return;
            }

            const { data } = await supabase
                .from('listings')
                .select('id')
                .eq('user_id', user.id)
                .eq('status', 'active');

            if (isMounted) {
                setSellCount(data?.length || 0);
            }
        }

        fetchActiveCount();

        return () => {
            isMounted = false;
        };
    }, [pathname, user]);

    return (
        <Tabs
            screenOptions={{
                headerShown: false,
                tabBarStyle: styles.tabBar,
                tabBarShowLabel: false,
                tabBarActiveTintColor: colors.primary,
                tabBarInactiveTintColor: colors.textTertiary,
            }}
        >
            <Tabs.Screen
                name="index"
                options={{
                    tabBarIcon: ({ focused }) => (
                        <TabIcon name="home" label="Home" focused={focused} sellCount={sellCount} />
                    ),
                }}
            />
            <Tabs.Screen
                name="auctions"
                options={{
                    tabBarIcon: ({ focused }) => (
                        <TabIcon
                            name="auctions"
                            label="Auctions"
                            focused={focused}
                            sellCount={sellCount}
                        />
                    ),
                }}
            />
            <Tabs.Screen
                name="sell"
                options={{
                    tabBarIcon: ({ focused }) => (
                        <TabIcon name="sell" label="Sell" focused={focused} sellCount={sellCount} />
                    ),
                }}
            />
            <Tabs.Screen
                name="inbox"
                options={{
                    tabBarIcon: ({ focused }) => (
                        <TabIcon name="inbox" label="Inbox" focused={focused} sellCount={sellCount} />
                    ),
                }}
            />
            <Tabs.Screen
                name="profile"
                options={{
                    tabBarIcon: ({ focused }) => (
                        <TabIcon name="profile" label="Profile" focused={focused} sellCount={sellCount} />
                    ),
                }}
            />
        </Tabs>
    );
}

const styles = StyleSheet.create({
    tabBar: {
        backgroundColor: colors.surface,
        borderTopWidth: 1,
        borderTopColor: colors.borderLight,
        height: 84,
        paddingBottom: 18,
        paddingTop: 8,
        elevation: 0,
    },
    tabIconContainer: {
        alignItems: 'center',
        justifyContent: 'center',
        gap: 4,
        minWidth: 56,
    },
    tabLabel: {
        ...typography.bodyMedium,
        fontSize: fontSize.xs,
    },
    tabLabelActive: {
        color: colors.primary,
    },
    tabLabelInactive: {
        color: colors.textTertiary,
    },
    sellButtonWrap: {
        alignItems: 'center',
        justifyContent: 'center',
        marginTop: -14,
        gap: 2,
    },
    sellButton: {
        width: 50,
        height: 50,
        borderRadius: 25,
        backgroundColor: colors.primary,
        alignItems: 'center',
        justifyContent: 'center',
        ...shadows.md,
    },
    sellLabel: {
        ...typography.bodyMedium,
        fontSize: fontSize.xs,
        color: colors.textSecondary,
    },
    sellBadge: {
        position: 'absolute',
        top: -5,
        right: -5,
        minWidth: 18,
        height: 18,
        borderRadius: 9,
        backgroundColor: colors.primary,
        borderWidth: 2,
        borderColor: colors.surface,
        alignItems: 'center',
        justifyContent: 'center',
        paddingHorizontal: 4,
    },
    sellBadgeText: {
        ...typography.bodySemiBold,
        fontSize: 9,
        color: colors.textInverse,
    },
});
