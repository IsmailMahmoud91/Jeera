import * as Linking from 'expo-linking';
import { useEffect, useState } from 'react';
import { AppState, Platform, StyleSheet, View } from 'react-native';

import { Button, T } from '@/components/ui';
import { checkForUpdate } from '@/data/updates';
import type { AvailableUpdate } from '@/data/updates';
import { colors, radius, toArabicDigits } from '@/theme';

/**
 * Tells the person a newer build exists and takes them to its download.
 * Checked when the screen opens and every time the app comes back to the front.
 * iPhone builds are updated through TestFlight or the App Store instead.
 */
export function UpdateBanner() {
  const [update, setUpdate] = useState<AvailableUpdate | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (Platform.OS === 'ios') return;
    let alive = true;
    const check = () => checkForUpdate().then((found) => alive && setUpdate(found));
    check();
    const sub = AppState.addEventListener('change', (state) => state === 'active' && check());
    return () => {
      alive = false;
      sub.remove();
    };
  }, []);

  if (!update) return null;

  const download = async () => {
    setFailed(false);
    try {
      await Linking.openURL(update.url);
    } catch {
      setFailed(true);
    }
  };

  return (
    <View style={styles.box} accessibilityRole="alert">
      <View style={{ flex: 1, gap: 2 }}>
        <T weight="semi" size={15} color={colors.onPrimary}>
          فيه تحديث جديد لجيرة
        </T>
        <T size={13} color={colors.onPrimary}>
          {failed
            ? 'ما قدرناش نفتح التحميل. جرّب تاني.'
            : `نسخة رقم ${toArabicDigits(update.build)}. نزّلها وثبّتها فوق النسخة دي.`}
        </T>
      </View>
      <Button label="حدّث" variant="onPrimary" onPress={download} style={styles.button} />
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    borderRadius: radius.lg,
    backgroundColor: colors.primary,
  },
  button: { minHeight: 44, paddingHorizontal: 18 },
});
