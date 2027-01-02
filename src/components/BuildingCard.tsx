import { Pressable, StyleSheet, View } from 'react-native';

import { Facade, litWindows } from '@/components/Logo';
import { T, Tag } from '@/components/ui';
import { locationLine } from '@/data/types';
import type { Building } from '@/data/types';
import { colors, radius, toArabicDigits } from '@/theme';

export const statusTag = (b: Building) =>
  b.status === 'delivered'
    ? ({ label: 'متسلّمة', tone: 'mint' } as const)
    : ({ label: 'تحت الإنشاء', tone: 'amber' } as const);

export const buildingTitle = (b: Building) => `${b.buildingLabel} · ${b.place}`;

/** "٤٦ جار منوّرين", or "لسه ضلمة" for a building with no group yet. */
export const groupLine = (b: Building) =>
  b.members > 0 ? `${toArabicDigits(b.members)} جار منوّرين` : 'لسه ضلمة';

export function BuildingCard({ building, onPress }: { building: Building; onPress: () => void }) {
  const tag = statusTag(building);
  const hasGroup = building.members > 0;
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.card, pressed && { opacity: 0.85 }]}
    >
      <Facade lit={litWindows(building.members)} />
      <View style={styles.body}>
        <View style={styles.row}>
          <T weight="semi" size={16} style={{ flexShrink: 1 }}>
            {buildingTitle(building)}
          </T>
          <Tag label={tag.label} tone={tag.tone} />
        </View>
        <View style={styles.row}>
          <T size={14} color={colors.muted} style={{ flexShrink: 1 }}>
            {locationLine(building)}
          </T>
          <T weight="semi" size={14} color={hasGroup ? colors.primary : colors.muted}>
            {groupLine(building)}
          </T>
        </View>
        {building.subtitle ? (
          <T size={13} color={colors.muted} numberOfLines={1}>
            {`المطوّر: ${building.subtitle}`}
          </T>
        ) : null}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    padding: 14,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  body: { flex: 1, minWidth: 0, gap: 8 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
});
