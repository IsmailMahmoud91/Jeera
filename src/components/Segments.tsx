import { Pressable, StyleSheet, View } from 'react-native';

import { T } from '@/components/ui';
import { colors, toArabicDigits } from '@/theme';

export interface Segment<K extends string> {
  key: K;
  label: string;
  /** Left out while it is not known yet. */
  count?: number;
}

/**
 * Tabs inside a screen: what it holds, each with how many. Every tab has the same width and
 * two fixed lines, so one label can never sit higher than its neighbours, whatever the font.
 */
export function Segments<K extends string>({
  items,
  value,
  onChange,
}: {
  items: Segment<K>[];
  value: K;
  onChange: (key: K) => void;
}) {
  return (
    <View accessibilityRole="tablist" style={styles.bar}>
      {items.map((item) => {
        const on = item.key === value;
        return (
          <Pressable
            key={item.key}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
            onPress={() => onChange(item.key)}
            style={[styles.tab, on && styles.tabOn]}
          >
            <T
              weight="semi"
              size={14}
              center
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.8}
              maxFontSizeMultiplier={1.1}
              color={on ? colors.onPrimary : colors.primary}
              style={styles.label}
            >
              {item.label}
            </T>
            <T
              size={12}
              center
              numberOfLines={1}
              maxFontSizeMultiplier={1.1}
              color={on ? colors.onPrimary : colors.muted}
              style={styles.count}
            >
              {item.count === undefined ? '…' : toArabicDigits(item.count)}
            </T>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', gap: 6 },
  tab: {
    flex: 1,
    height: 58,
    paddingHorizontal: 2,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.mint,
  },
  tabOn: { backgroundColor: colors.primary },
  label: { alignSelf: 'stretch', height: 24, lineHeight: 24 },
  count: { alignSelf: 'stretch', height: 18, lineHeight: 18 },
});
