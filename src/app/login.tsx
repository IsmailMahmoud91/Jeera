import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';

import { Logo } from '@/components/Logo';
import { Button, Notice, Screen, T } from '@/components/ui';
import { ApiError, api } from '@/data/api';
import { ltr } from '@/data/types';
import { useSession } from '@/state/session';
import { colors, fonts, radius } from '@/theme';

/** Egyptian mobile numbers: 10 digits after +20, starting with 10, 11, 12 or 15. */
const isValidPhone = (digits: string) => /^1[0125]\d{8}$/.test(digits);

export default function Login() {
  const session = useSession();
  const [step, setStep] = useState<'phone' | 'code'>('phone');
  const [phone, setPhone] = useState('');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const digits = phone.replace(/\D/g, '').replace(/^0/, '');
  const e164 = `+20${digits}`;
  const phoneOk = isValidPhone(digits);
  const codeOk = /^\d{6}$/.test(code);

  const sendCode = async () => {
    if (!phoneOk || busy) return;
    setBusy(true);
    setError(null);
    try {
      await api.requestOtp(e164);
      setCode('');
      setStep('code');
    } catch {
      setError('الرمز ما اتبعتش. اتأكد من الرقم والنت وجرّب تاني.');
    } finally {
      setBusy(false);
    }
  };

  const verify = async () => {
    if (!codeOk || busy) return;
    setBusy(true);
    setError(null);
    try {
      await api.verifyOtp(e164, code);
      session.finishOnboarding();
      router.replace('/search');
    } catch (e) {
      setError(
        e instanceof ApiError && e.code === 'invalid_code'
          ? 'الرمز غلط أو انتهى. جرّب تاني أو اطلب رمز جديد.'
          : 'ما قدرناش نأكد الرمز. اتأكد من النت وجرّب تاني.',
      );
      setBusy(false);
    }
  };

  return (
    <Screen style={{ paddingTop: 56, gap: 18 }}>
      <View style={{ alignSelf: 'flex-start' }}>
        <Logo size={64} />
      </View>
      <T weight="bold" size={28}>
        {step === 'phone' ? 'أهلاً بيك في جيرة' : 'اكتب رمز التأكيد'}
      </T>
      <T color={colors.muted}>
        {step === 'phone' ? 'ادخل برقم موبايلك، وهنبعتلك رمز تأكيد في رسالة.' : `بعتنا رمز من ٦ أرقام على ${ltr(e164)}`}
      </T>

      {step === 'phone' ? (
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
              onSubmitEditing={sendCode}
              placeholder="10 0000 0000"
              placeholderTextColor={colors.muted}
              maxLength={13}
              style={[styles.input, { flex: 1 }]}
            />
          </View>
        </View>
      ) : (
        <View style={{ gap: 6 }}>
          <T weight="semi" size={13}>
            رمز التأكيد
          </T>
          <TextInput
            accessibilityLabel="رمز التأكيد"
            keyboardType="number-pad"
            textContentType="oneTimeCode"
            autoComplete="sms-otp"
            autoFocus
            value={code}
            onChangeText={(next) => setCode(next.replace(/\D/g, '').slice(0, 6))}
            onSubmitEditing={verify}
            placeholder="000000"
            placeholderTextColor={colors.muted}
            maxLength={6}
            style={[styles.input, styles.otp]}
          />
        </View>
      )}

      {api.mode === 'mock' && step === 'code' ? (
        <Notice tone="amber">وضع التجربة: مفيش رسايل بتتبعت. اكتب أي ٦ أرقام.</Notice>
      ) : null}
      {error ? (
        <T size={13} color={colors.danger}>
          {error}
        </T>
      ) : null}

      {step === 'phone' ? (
        <Button label="ابعتلي الرمز" onPress={sendCode} disabled={!phoneOk || busy} />
      ) : (
        <>
          <Button label="ادخل" onPress={verify} disabled={!codeOk || busy} />
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              setStep('phone');
              setError(null);
            }}
            style={styles.link}
          >
            <T weight="semi" size={14} color={colors.primary} center>
              غيّر الرقم
            </T>
          </Pressable>
        </>
      )}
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
  otp: { height: 60, textAlign: 'center', fontSize: 24, letterSpacing: 8, fontFamily: fonts.semi },
  link: { minHeight: 44, justifyContent: 'center' },
});
