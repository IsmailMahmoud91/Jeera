import { BalooBhaijaan2_800ExtraBold } from '@expo-google-fonts/baloo-bhaijaan-2';
import { Tajawal_400Regular, Tajawal_500Medium, Tajawal_700Bold } from '@expo-google-fonts/tajawal';
import { useFonts } from 'expo-font';
import { Stack, router, usePathname } from 'expo-router';
import type { Href } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { I18nManager, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { listenForPush, registerPhone } from '@/push';
import { SessionProvider, useSession } from '@/state/session';
import { refreshUnread } from '@/state/unread';
import { colors } from '@/theme';

// The app is Arabic-only and lays itself out with `direction: 'rtl'` on each screen.
// Turning the system-level flip off keeps devices set to Arabic from flipping it twice.
I18nManager.allowRTL(false);

/**
 * Connects notifications to the signed-in person: keeps this phone registered, and opens the
 * screen a tapped notification points to once the app has finished starting.
 */
function PushConnector() {
  const { phone } = useSession();
  const started = usePathname() !== '/';
  const [path, setPath] = useState<string | null>(null);

  useEffect(() => listenForPush(setPath, refreshUnread), []);
  useEffect(() => {
    if (phone) registerPhone().catch(() => undefined);
  }, [phone]);
  useEffect(() => {
    if (!path || !phone || !started) return;
    setPath(null);
    router.navigate(path as Href);
  }, [path, phone, started]);

  return null;
}

export default function RootLayout() {
  const [loaded, error] = useFonts({
    Tajawal_400Regular,
    Tajawal_500Medium,
    Tajawal_700Bold,
    BalooBhaijaan2_800ExtraBold,
  });

  // Hold a plain lavender screen (same as the splash) until the fonts are in.
  if (!loaded && !error) return <View style={{ flex: 1, backgroundColor: colors.bg }} />;

  return (
    <SafeAreaProvider>
      <SessionProvider>
        <PushConnector />
        <StatusBar style="dark" />
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }} />
      </SessionProvider>
    </SafeAreaProvider>
  );
}
