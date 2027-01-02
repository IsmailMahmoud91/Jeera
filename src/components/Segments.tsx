import { Pressable, ScrollView, StyleSheet } from 'react-native';

import { T } from '@/components/ui';
import { colors, toArabicDigits } from '@/theme';

export interface Segment<K extends string> {
  key: K;
  label: string;
  /** Left out while it is not known yet. */
  count?: number;
}

/** Tabs inside a screen: what it holds, each with how many. */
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
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={styles.bar}
      accessibilityRole="tablist"
    >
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
            <T weight="semi" size={14} color={on ? colors.onPrimary : colors.primary}>
              {item.label}
            </T>
            {item.count !== undefined ? (
              <T size={11} color={on ? colors.onPrimary : colors.muted}>
                {toArabicDigits(item.count)}
              </T>
            ) : null}
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  bar: { flexGrow: 1, flexDirection: 'row', gap: 6 },
  tab: {
    flexGrow: 1,
    minHeight: 52,
    minWidth: 76,
    paddingHorizontal: 8,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.mint,
  },
  tabOn: { backgroundColor: colors.primary },
});
