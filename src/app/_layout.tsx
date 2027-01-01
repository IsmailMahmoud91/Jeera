import { BalooBhaijaan2_800ExtraBold } from '@expo-google-fonts/baloo-bhaijaan-2';
import { Tajawal_400Regular, Tajawal_500Medium, Tajawal_700Bold } from '@expo-google-fonts/tajawal';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import { ShareIntentProvider } from 'expo-share-intent';
import { StatusBar } from 'expo-status-bar';
import { I18nManager, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { ShareCatcher } from '@/components/ShareCatcher';
import { SessionProvider } from '@/state/session';
import { colors } from '@/theme';

// The app is Arabic-only and lays itself out with `direction: 'rtl'` on each screen.
// Turning the system-level flip off keeps devices set to Arabic from flipping it twice.
I18nManager.allowRTL(false);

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
    <ShareIntentProvider>
    <SafeAreaProvider>
      <SessionProvider>
        <ShareCatcher />
        <StatusBar style="dark" />
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }} />
      </SessionProvider>
    </SafeAreaProvider>
    </ShareIntentProvider>
  );
}
