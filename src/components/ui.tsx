import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { ActivityIndicator, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import type { StyleProp, TextInputProps, TextProps, TextStyle, ViewStyle } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Icon } from '@/components/Icon';
import { colors, fonts, radius, space } from '@/theme';

type Weight = keyof typeof fonts;

/**
 * Where a line of Arabic should sit. Screens lay themselves out with `direction: 'rtl'`,
 * and inside such a layout Android and iOS treat "right" as the far side and push the
 * text to the left. Leaving the alignment to the platform puts Arabic on the right,
 * where it belongs. The browser is the other way round and needs it said outright.
 */
const START_ALIGN = Platform.OS === 'web' ? ('right' as const) : undefined;

/** App text: Arabic font, aligned to the start of an RTL line. Use instead of <Text>. */
export function T({
  weight = 'regular',
  size = 15,
  color = colors.ink,
  center = false,
  style,
  ...rest
}: TextProps & { weight?: Weight; size?: number; color?: string; center?: boolean }) {
  return (
    <Text
      // Large system fonts still grow the text, but not past what the layouts can hold.
      maxFontSizeMultiplier={1.3}
      {...rest}
      style={[
        {
          // Big bold lines are headlines: they get the display face.
          fontFamily: weight === 'bold' && size >= 22 ? fonts.display : fonts[weight],
          fontSize: size,
          lineHeight: Math.round(size * 1.55),
          color,
          textAlign: center ? 'center' : START_ALIGN,
          writingDirection: 'rtl',
          // Android pads Arabic fonts unevenly, which pushes a label off the middle of its button.
          includeFontPadding: false,
          textAlignVertical: 'center',
        },
        style,
      ]}
    />
  );
}

/** A page that is still fetching: never an empty screen. */
export function Loading() {
  return (
    <View style={{ flex: 1, minHeight: 240, alignItems: 'center', justifyContent: 'center' }}>
      <ActivityIndicator accessibilityLabel="بيحمّل" size="large" color={colors.primary} />
    </View>
  );
}

export function Screen({
  children,
  scroll = false,
  style,
  footer,
}: {
  children: ReactNode;
  scroll?: boolean;
  style?: StyleProp<ViewStyle>;
  /** Pinned under the content, above the safe area */
  footer?: ReactNode;
}) {
  return (
    <SafeAreaView style={styles.safe}>
      {scroll ? (
        <ScrollView
          contentContainerStyle={[styles.body, style]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {children}
        </ScrollView>
      ) : (
        <View style={[styles.body, styles.fill, style]}>{children}</View>
      )}
      {footer ? <View style={styles.footer}>{footer}</View> : null}
    </SafeAreaView>
  );
}

export function Button({
  label,
  onPress,
  variant = 'primary',
  disabled = false,
  style,
}: {
  label: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'danger' | 'onPrimary' | 'accent';
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const palette = {
    primary: { bg: colors.primary, fg: colors.onPrimary, border: colors.primary },
    secondary: { bg: colors.surface, fg: colors.ink, border: colors.borderStrong },
    danger: { bg: colors.surface, fg: colors.danger, border: colors.borderStrong },
    onPrimary: { bg: colors.onPrimary, fg: colors.primary, border: colors.onPrimary },
    accent: { bg: colors.accent, fg: colors.ink, border: colors.accent },
  }[variant];
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        { backgroundColor: palette.bg, borderColor: palette.border },
        disabled && styles.disabled,
        pressed && styles.pressed,
        style,
      ]}
    >
      <T weight="bold" size={16} color={palette.fg} center>
        {label}
      </T>
    </Pressable>
  );
}

export function Chip({
  label,
  selected,
  onPress,
  shape = 'pill',
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
  shape?: 'pill' | 'block';
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={[
        shape === 'pill' ? styles.chip : styles.chipBlock,
        selected
          ? { backgroundColor: colors.primary, borderColor: colors.primary }
          : { backgroundColor: colors.surface, borderColor: colors.borderStrong },
      ]}
    >
      <T weight="semi" size={14} color={selected ? colors.onPrimary : colors.ink} center>
        {label}
      </T>
    </Pressable>
  );
}

/** One choice out of a short list: a full-width row with a radio mark. */
export function OptionRow({
  label,
  hint,
  selected,
  onPress,
  style,
}: {
  label: string;
  hint?: string;
  selected: boolean;
  onPress: () => void;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={({ pressed }) => [styles.option, selected && styles.optionOn, pressed && { opacity: 0.85 }, style]}
    >
      <View style={[styles.radio, selected && styles.radioOn]}>
        {selected ? <View style={styles.radioDot} /> : null}
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <T weight={selected ? 'semi' : 'medium'} size={16}>
          {label}
        </T>
        {hint ? (
          <T size={13} color={colors.muted}>
            {hint}
          </T>
        ) : null}
      </View>
    </Pressable>
  );
}

export function Tag({ label, tone }: { label: string; tone: 'amber' | 'mint' | 'ink' | 'danger' }) {
  const palette = {
    amber: { bg: colors.amberBg, fg: colors.amberFg },
    mint: { bg: colors.mint, fg: colors.ink },
    ink: { bg: colors.primary, fg: colors.onPrimary },
    danger: { bg: colors.dangerBg, fg: colors.danger },
  }[tone];
  return (
    <View style={[styles.tag, { backgroundColor: palette.bg }]}>
      <T weight="semi" size={12} color={palette.fg}>
        {label}
      </T>
    </View>
  );
}

export function Field({
  label,
  ltr = false,
  style,
  ...input
}: TextInputProps & { label: string; ltr?: boolean; style?: StyleProp<TextStyle> }) {
  return (
    <View style={styles.field}>
      <T weight="semi" size={13}>
        {label}
      </T>
      <TextInput
        accessibilityLabel={label}
        placeholderTextColor={colors.muted}
        {...input}
        style={[
          styles.input,
          ltr
            ? { textAlign: 'left', writingDirection: 'ltr' }
            : { textAlign: 'right', writingDirection: 'rtl' },
          style,
        ]}
      />
    </View>
  );
}

export function BackLink({ label = 'رجوع' }: { label?: string }) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => (router.canGoBack() ? router.back() : router.replace('/search'))}
      style={styles.back}
    >
      <Icon name="back" size={20} color={colors.primary} />
      <T weight="semi" size={15} color={colors.primary}>
        {label}
      </T>
    </Pressable>
  );
}

export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.card, style]}>{children}</View>;
}

export function Notice({ children, tone = 'mint' }: { children: string; tone?: 'mint' | 'amber' }) {
  const amber = tone === 'amber';
  return (
    <View style={[styles.notice, { backgroundColor: amber ? colors.amberBg : colors.mint }]}>
      <T size={14} color={amber ? colors.amberFg : colors.ink}>
        {children}
      </T>
    </View>
  );
}

const styles = StyleSheet.create({
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 56,
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  optionOn: { borderColor: colors.primary, borderWidth: 2, paddingHorizontal: 13, backgroundColor: colors.mint },
  radio: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    borderColor: colors.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioOn: { borderColor: colors.primary },
  radioDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.primary },
  safe: { flex: 1, backgroundColor: colors.bg, direction: 'rtl' },
  fill: { flex: 1 },
  body: { paddingHorizontal: space.xl, paddingTop: space.lg, paddingBottom: space.xxl, gap: 14 },
  footer: { paddingHorizontal: space.xl, paddingBottom: space.lg, paddingTop: space.sm, gap: space.sm },
  button: {
    minHeight: 54,
    borderRadius: radius.pill,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: space.xl,
  },
  disabled: { opacity: 0.45 },
  pressed: { opacity: 0.85 },
  chip: {
    minHeight: 44,
    paddingHorizontal: 14,
    borderRadius: radius.pill,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipBlock: {
    minHeight: 46,
    flexGrow: 1,
    flexBasis: '30%',
    paddingHorizontal: space.sm,
    borderRadius: radius.sm,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tag: { alignSelf: 'flex-start', paddingHorizontal: 10, paddingVertical: 2, borderRadius: 10 },
  field: { gap: 6 },
  input: {
    height: 52,
    paddingHorizontal: space.lg,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    backgroundColor: colors.surface,
    color: colors.ink,
    fontFamily: fonts.regular,
    fontSize: 16,
  },
  back: { alignSelf: 'flex-start', minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 4 },
  card: {
    padding: space.lg,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    gap: space.sm,
  },
  notice: { paddingHorizontal: 14, paddingVertical: space.md, borderRadius: radius.md },
});
