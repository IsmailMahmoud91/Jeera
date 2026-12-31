import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, StyleSheet, View } from 'react-native';

import { Logo } from '@/components/Logo';
import { T } from '@/components/ui';
import { useSession } from '@/state/session';
import { colors } from '@/theme';

const SPLASH_MS = 2200;

/** Animated splash, then routes to onboarding, login or search. */
export default function Splash() {
  const session = useSession();
  const pop = useRef(new Animated.Value(0)).current;
  const rise = useRef(new Animated.Value(0)).current;
  const [timeUp, setTimeUp] = useState(false);

  useEffect(() => {
    let alive = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .catch(() => false)
      .then((reduce) => {
        if (!alive) return;
        if (reduce) {
          pop.setValue(1);
          rise.setValue(1);
          return;
        }
        Animated.sequence([
          Animated.timing(pop, {
            toValue: 1,
            duration: 700,
            easing: Easing.out(Easing.back(1.6)),
            useNativeDriver: true,
          }),
          Animated.timing(rise, {
            toValue: 1,
            duration: 500,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: true,
          }),
        ]).start();
      });
    const timer = setTimeout(() => setTimeUp(true), SPLASH_MS);
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [pop, rise]);

  useEffect(() => {
    if (!timeUp || !session.ready) return;
    if (!session.onboarded) router.replace('/onboarding');
    else if (!session.phone) router.replace('/login');
    else router.replace('/search');
  }, [timeUp, session.ready, session.onboarded, session.phone]);

  return (
    <View style={styles.root}>
      <StatusBar style="light" />
      <Animated.View
        style={{
          opacity: pop,
          transform: [{ scale: pop.interpolate({ inputRange: [0, 1], outputRange: [0.55, 1] }) }],
        }}
      >
        <Logo size={112} inverted />
      </Animated.View>
      <Animated.View
        style={{
          alignItems: 'center',
          opacity: rise,
          transform: [{ translateY: rise.interpolate({ inputRange: [0, 1], outputRange: [14, 0] }) }],
        }}
      >
        <T weight="bold" size={52} color={colors.surface} center style={{ lineHeight: 72 }}>
          جيرة
        </T>
        <T size={18} color={colors.surface} center>
          اعرف جيرانك قبل ما تسكن
        </T>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 20,
    padding: 24,
  },
});
