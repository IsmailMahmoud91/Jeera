import { Tabs } from 'expo-router';
import type { ColorValue } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Path } from 'react-native-svg';

import { colors, fonts } from '@/theme';

function SearchIcon({ color }: { color: ColorValue }) {
  return (
    <Svg width={22} height={22} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={1.8} strokeLinecap="round">
      <Circle cx={11} cy={11} r={7} />
      <Path d="M16.5 16.5L21 21" />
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
      <Tabs.Screen name="search" options={{ title: 'البحث', tabBarIcon: ({ color }) => <SearchIcon color={color} /> }} />
      <Tabs.Screen name="chats" options={{ title: 'الشات', tabBarIcon: ({ color }) => <ChatIcon color={color} /> }} />
      <Tabs.Screen name="groups" options={{ title: 'مجموعاتي', tabBarIcon: ({ color }) => <BuildingsIcon color={color} /> }} />
    </Tabs>
  );
}
