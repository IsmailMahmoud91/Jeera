import { Tabs } from 'expo-router';
import { useEffect } from 'react';
import { AppState } from 'react-native';
import type { ColorValue } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';

import { refreshUnread, useUnread } from '@/state/unread';
import { colors, fonts, toArabicDigits } from '@/theme';

function HomeIcon({ color }: { color: ColorValue }) {
  return (
    <Svg width={22} height={22} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={1.8} strokeLinecap="round">
      <Path d="M4 11l8-7 8 7v9h-5.5v-5.5h-5V20H4z" strokeLinejoin="round" />
    </Svg>
  );
}

function ChatIcon({ color }: { color: ColorValue }) {
  return (
    <Svg width={22} height={22} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
      <Path d="M4 5h16v11H9l-5 4z" />
      <Path d="M8 9h8M8 12.5h5" />
    </Svg>
  );
}

function BuildingsIcon({ color }: { color: ColorValue }) {
  return (
    <Svg width={22} height={22} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
      <Path d="M5 20V5h9v15M14 10h5v10M3 20h18M8 9h3M8 13h3" />
    </Svg>
  );
}

export default function TabsLayout() {
  // Arabic labels are taller than the default bar allows, so size the bar ourselves.
  const insets = useSafeAreaInsets();
  const unread = useUnread();
  // Keep the badge right while the app is open, with or without notifications.
  useEffect(() => {
    refreshUnread();
    const timer = setInterval(() => AppState.currentState === 'active' && refreshUnread(), 60_000);
    const sub = AppState.addEventListener('change', (s) => s === 'active' && refreshUnread());
    return () => {
      clearInterval(timer);
      sub.remove();
    };
  }, []);
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.muted,
        tabBarLabelStyle: { fontFamily: fonts.semi, fontSize: 12, lineHeight: 18 },
        tabBarStyle: {
          backgroundColor: colors.surface,
          borderTopColor: colors.border,
          direction: 'rtl',
          height: 74 + insets.bottom,
          paddingTop: 6,
          paddingBottom: insets.bottom + 8,
        },
        sceneStyle: { backgroundColor: colors.bg },
      }}
    >
      <Tabs.Screen name="search" options={{ title: 'الرئيسية', tabBarIcon: ({ color }) => <HomeIcon color={color} /> }} />
      <Tabs.Screen name="chats" options={{
          title: 'الشات',
          tabBarIcon: ({ color }) => <ChatIcon color={color} />,
          tabBarBadge: unread ? (unread > 99 ? '+٩٩' : toArabicDigits(unread)) : undefined,
          tabBarBadgeStyle: { backgroundColor: colors.primary, color: colors.onPrimary, fontFamily: fonts.semi, fontSize: 11 },
        }}
      />
      <Tabs.Screen name="groups" options={{ title: 'مجموعاتي', tabBarIcon: ({ color }) => <BuildingsIcon color={color} /> }} />
    </Tabs>
  );
}
