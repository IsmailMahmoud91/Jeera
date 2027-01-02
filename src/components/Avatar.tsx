import { StyleSheet, View } from 'react-native';

import { Icon } from '@/components/Icon';
import type { IconName } from '@/components/Icon';
import { T } from '@/components/ui';
import { colors } from '@/theme';

// Deep enough for white text, and far enough apart to tell neighbours from each other.
const TONES = ['#3F3A8C', '#A8481B', '#1C7358', '#9A3468', '#2A6AA3', '#6B4FA8', '#8A6A12'];

const hash = (text: string) => {
  let h = 0;
  for (let i = 0; i < text.length; i += 1) h = (h * 31 + text.charCodeAt(i)) >>> 0;
  return h;
};

/** The colour that stands for one person across the app. */
export const toneFor = (name: string) => TONES[hash(name) % TONES.length];

/** "م. أحمد" -> "أ": the first letter of the name itself, skipping a short title before it. */
const initialOf = (name: string) => {
  const words = name.trim().split(/\s+/);
  const word = words.find((w) => w.replace(/[.\u0640]/g, '').length > 1) ?? words[0] ?? '';
  return [...word.replace(/^ال/, '')][0] ?? '؟';
};

/** A person, shown as their initial on their own colour. */
export function Avatar({ name, size = 36 }: { name: string; size?: number }) {
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no"
      style={[styles.round, { width: size, height: size, borderRadius: size / 2, backgroundColor: toneFor(name) }]}
    >
      <T weight="semi" size={size * 0.44} color="#FFFFFF" center>
        {initialOf(name)}
      </T>
    </View>
  );
}

/** A room: a building's own group, or an area's community. */
export function RoomAvatar({ kind, size = 48 }: { kind: 'building' | 'area'; size?: number }) {
  const icon: IconName = kind === 'area' ? 'people' : 'building';
  return (
    <View
      style={[
        styles.round,
        {
          width: size,
          height: size,
          borderRadius: size * 0.34,
          backgroundColor: kind === 'area' ? colors.amberBg : colors.primary,
        },
      ]}
    >
      <Icon name={icon} size={size * 0.5} color={kind === 'area' ? colors.amberFg : colors.onPrimary} />
    </View>
  );
}

const styles = StyleSheet.create({
  round: { alignItems: 'center', justifyContent: 'center' },
});
