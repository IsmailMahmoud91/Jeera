import { Pressable, StyleSheet, View } from 'react-native';

import { Facade, litWindows } from '@/components/Logo';
import { T, Tag } from '@/components/ui';
import { locationLine } from '@/data/types';
import type { Building } from '@/data/types';
import { colors, radius, toArabicDigits } from '@/theme';

export const statusTag = (b: Building) =>
  !b.status
    ? null
    : b.status === 'delivered'
      ? ({ label: 'متسلّمة', tone: 'mint' } as const)
      : ({ label: 'تحت الإنشاء', tone: 'amber' } as const);

export const buildingTitle = (b: Building) => `${b.buildingLabel} · ${b.place}`;

/** "٤٦ جار منوّرين", or "لسه ضلمة" for a building with no group yet. */
export const groupLine = (b: Building) =>
  b.members > 0 ? `${toArabicDigits(b.members)} جار منوّرين` : 'لسه ضلمة';

export function BuildingCard({
  building,
  onPress,
  under,
}: {
  building: Building;
  onPress: () => void;
  /** What the heading above already says, so a long list does not repeat it on every card. */
  under?: 'place' | 'place and developer';
}) {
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
        <T weight="semi" size={16}>
          {under ? building.buildingLabel : buildingTitle(building)}
        </T>
        {under ? null : (
          <T size={13} color={colors.muted}>
            {locationLine(building)}
          </T>
        )}
        {building.subtitle && under !== 'place and developer' ? (
          <T size={13} color={colors.muted} numberOfLines={1}>
            {`المطوّر: ${building.subtitle}`}
          </T>
        ) : null}
        <View style={styles.row}>
          <T weight="semi" size={13} color={hasGroup ? colors.primary : colors.muted} style={{ flexShrink: 1 }}>
            {groupLine(building)}
          </T>
          {tag ? <Tag label={tag.label} tone={tag.tone} /> : null}
        </View>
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
  body: { flex: 1, minWidth: 0, gap: 4 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
});
