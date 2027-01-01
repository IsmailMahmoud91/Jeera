import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Svg, { Circle, Path, Rect } from 'react-native-svg';

import { Button, Screen, T } from '@/components/ui';
import { useSession } from '@/state/session';
import { colors } from '@/theme';

const STEPS = [
  {
    title: 'دوّر على عمارتك',
    text: 'في كمبوند أو عمارة مستقلة، في بيت الوطن أو أي منطقة تانية. اكتب اسم المكان أو رقم العمارة.',
    cta: 'التالي',
  },
  {
    title: 'أثبت إنك من العمارة',
    text: 'ارفع صورة العقد أو إيصال، والمشرف يراجعها. كده المجموعة تفضل للجيران بس.',
    cta: 'التالي',
  },
  {
    title: 'ادخل مجموعة جيرانك',
    text: 'بعد الموافقة تدخل شات عمارتك وكوميونتي منطقتك جوه جيرة. ولو مفيش مجموعة، ابدأها انت وابقى المشرف.',
    cta: 'يلا نبدأ',
  },
] as const;

function Art({ step }: { step: number }) {
  if (step === 0) {
    return (
      <Svg width={220} height={200} viewBox="0 0 240 220" fill="none">
        <Rect x={24} y={80} width={56} height={120} rx={8} fill={colors.paper} />
        <Rect x={92} y={44} width={56} height={156} rx={8} fill={colors.primary} />
        <Rect x={160} y={100} width={56} height={100} rx={8} fill={colors.paper} />
        <Circle cx={168} cy={76} r={30} fill={colors.bg} stroke={colors.ink} strokeWidth={6} />
        <Path d="M190 98 L212 120" stroke={colors.ink} strokeWidth={8} strokeLinecap="round" />
      </Svg>
    );
  }
  if (step === 1) {
    return (
      <Svg width={220} height={200} viewBox="0 0 240 220" fill="none">
        <Rect x={56} y={24} width={128} height={172} rx={14} fill={colors.paper} />
        <Rect x={76} y={50} width={88} height={10} rx={5} fill={colors.window} />
        <Rect x={76} y={74} width={64} height={10} rx={5} fill={colors.window} />
        <Rect x={76} y={98} width={88} height={10} rx={5} fill={colors.ink} />
        <Circle cx={170} cy={168} r={34} fill={colors.primary} />
        <Path
          d="M155 168 l11 11 l20 -22"
          stroke={colors.onPrimary}
          strokeWidth={7}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </Svg>
    );
  }
  return (
    <Svg width={220} height={200} viewBox="0 0 240 220" fill="none">
      <Path
        d="M36 40 h112 a14 14 0 0 1 14 14 v44 a14 14 0 0 1 -14 14 H76 l-22 18 v-18 H36 a14 14 0 0 1 -14 -14 V54 a14 14 0 0 1 14 -14 Z"
        fill={colors.paper}
      />
      <Rect x={42} y={62} width={76} height={10} rx={5} fill={colors.primary} />
      <Path
        d="M204 108 H100 a14 14 0 0 0 -14 14 v40 a14 14 0 0 0 14 14 h66 l22 18 v-18 h16 a14 14 0 0 0 14 -14 v-40 a14 14 0 0 0 -14 -14 Z"
        fill={colors.primary}
      />
      <Circle cx={122} cy={142} r={7} fill={colors.onPrimary} />
      <Circle cx={152} cy={142} r={7} fill={colors.onPrimary} />
      <Circle cx={182} cy={142} r={7} fill={colors.onPrimary} />
    </Svg>
  );
}

export default function Onboarding() {
  const session = useSession();
  const [step, setStep] = useState(0);
  const current = STEPS[step];

  const finish = () => {
    session.finishOnboarding();
    router.replace('/login');
  };

  return (
    <Screen style={{ gap: 20 }}>
      <Pressable accessibilityRole="button" onPress={finish} style={styles.skip}>
        <T weight="semi" size={14} color={colors.primary}>
          تخطّي
        </T>
      </Pressable>
      <View style={styles.art}>
        <Art step={step} />
      </View>
      <T weight="bold" size={28}>
        {current.title}
      </T>
      <T size={16} color={colors.muted}>
        {current.text}
      </T>
      <View style={styles.bottom}>
        <View style={styles.dots} accessibilityElementsHidden importantForAccessibility="no">
          {STEPS.map((_, i) => (
            <View key={i} style={[styles.dot, i === step && styles.dotOn]} />
          ))}
        </View>
        <Button
          label={current.cta}
          onPress={() => (step < STEPS.length - 1 ? setStep(step + 1) : finish())}
          style={{ paddingHorizontal: 32 }}
        />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  skip: { alignSelf: 'flex-end', minHeight: 44, justifyContent: 'center' },
  art: {
    height: 300,
    borderRadius: 28,
    backgroundColor: colors.mint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bottom: {
    marginTop: 'auto',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  dots: { flexDirection: 'row', gap: 6 },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.dashed },
  dotOn: { width: 24, backgroundColor: colors.primary },
});
