import { useEffect, useState } from 'react';
import { AppState, StyleSheet, View } from 'react-native';

import { Icon } from '@/components/Icon';
import { Button, T } from '@/components/ui';
import { getPushState, turnOnPush } from '@/push';
import type { PushState } from '@/push';
import { colors, radius } from '@/theme';

/** Offers to turn notifications on, and disappears once they are. */
export function PushCard() {
  const [state, setState] = useState<PushState>('none');
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let alive = true;
    const check = () =>
      getPushState()
        .then((s) => alive && setState(s))
        .catch(() => undefined);
    check();
    // Coming back from the phone's settings.
    const sub = AppState.addEventListener('change', (s) => s === 'active' && check());
    return () => {
      alive = false;
      sub.remove();
    };
  }, []);

  if ((state === 'on' && !failed) || state === 'none') return null;

  const turnOn = async () => {
    setBusy(true);
    setFailed(false);
    try {
      setState(await turnOnPush());
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={styles.card}>
      <View style={styles.row}>
        <Icon name="bell" size={24} color={colors.primary} />
        <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
          <T weight="semi" size={16}>
            اعرف أول ما جيرانك يكتبوا
          </T>
          <T size={13} color={colors.muted}>
            {failed
              ? 'الإشعارات ما اشتغلتش. اتأكد من النت وجرّب تاني.'
              : state === 'blocked'
                ? 'الإشعارات مقفولة من إعدادات الموبايل. افتحها لجيرة من هناك.'
                : 'شغّل الإشعارات عشان ما يفوتكش كلام عمارتك.'}
          </T>
        </View>
      </View>
      <Button label={state === 'blocked' ? 'افتح الإعدادات' : 'شغّل الإشعارات'} onPress={turnOn} disabled={busy} />
    </View>
  );
}

const styles = StyleSheet.create({
  card: { gap: 12, padding: 16, borderRadius: radius.lg, backgroundColor: colors.mint },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
});
