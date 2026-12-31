import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';

import { Logo } from '@/components/Logo';
import { Button, Screen, T } from '@/components/ui';
import { useSession } from '@/state/session';
import { colors, fonts, radius } from '@/theme';

/** Egyptian mobile numbers: 10 digits after +20, starting with 10, 11, 12 or 15. */
const isValidPhone = (digits: string) => /^1[0125]\d{8}$/.test(digits);

export default function Login() {
  const session = useSession();
  const [phone, setPhone] = useState('');
  const digits = phone.replace(/\D/g, '').replace(/^0/, '');
  const valid = isValidPhone(digits);

  // TODO(backend): send an SMS code here and verify it before signing in.
  const submit = () => {
    if (!valid) return;
    session.signIn(`+20${digits}`);
    router.replace('/search');
  };

  return (
    <Screen style={{ paddingTop: 56, gap: 18 }}>
      <View style={{ alignSelf: 'flex-start' }}>
        <Logo size={64} />
      </View>
      <T weight="bold" size={28}>
        أهلاً بيك في جيرة
      </T>
      <T color={colors.muted}>ادخل برقم موبايلك، وهنبعتلك كود تأكيد في رسالة.</T>
      <View style={{ gap: 6 }}>
        <T weight="semi" size={13}>
          رقم الموبايل
        </T>
        <View style={styles.row}>
          <View style={styles.code}>
            <T weight="semi" size={16} center style={{ writingDirection: 'ltr' }}>
              +20
            </T>
          </View>
          <TextInput
            accessibilityLabel="رقم الموبايل"
            keyboardType="phone-pad"
            value={phone}
            onChangeText={setPhone}
            onSubmitEditing={submit}
            placeholder="10 0000 0000"
            placeholderTextColor={colors.muted}
            maxLength={13}
            style={styles.input}
          />
        </View>
      </View>
      <Button label="ادخل" onPress={submit} disabled={!valid} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  // Phone numbers read left to right even in an RTL screen.
  row: { flexDirection: 'row', gap: 8, direction: 'ltr' },
  code: {
    width: 68,
    height: 52,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  input: {
    flex: 1,
    minWidth: 0,
    height: 52,
    paddingHorizontal: 16,
    borderRadius: radius.md,
    borderWidth: 1.5,
    borderColor: colors.primary,
    backgroundColor: colors.surface,
    color: colors.ink,
    fontFamily: fonts.regular,
    fontSize: 16,
    textAlign: 'left',
    writingDirection: 'ltr',
  },
});
