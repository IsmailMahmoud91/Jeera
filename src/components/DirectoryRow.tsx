import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { Icon } from '@/components/Icon';
import type { IconName } from '@/components/Icon';
import { T } from '@/components/ui';
import { areaName } from '@/data/types';
import type { City } from '@/data/types';
import { colors, radius } from '@/theme';

/** One place or company in the directory: opens the page with everything inside it. */
export function DirectoryRow({
  icon,
  title,
  hint,
  facts,
  onPress,
}: {
  icon: IconName;
  title: string;
  hint?: string;
  facts?: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.row, pressed && { opacity: 0.85 }]}
    >
      <View style={styles.icon}>
        <Icon name={icon} size={22} color={colors.primary} />
      </View>
      <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
        <T weight="semi" size={16}>
          {title}
        </T>
        {hint ? (
          <T size={13} color={colors.muted}>
            {hint}
          </T>
        ) : null}
        {facts ? (
          <T size={13} color={colors.muted}>
            {facts}
          </T>
        ) : null}
      </View>
      <Icon name="forward" size={20} color={colors.muted} />
    </Pressable>
  );
}

export const openPlace = (city: City, area?: string, asked?: { number?: string; structure?: string }) =>
  router.push({
    pathname: '/place',
    params: { city, area: area ?? '', number: asked?.number ?? '', structure: asked?.structure ?? '' },
  });
export const openDeveloper = (id: string) => router.push({ pathname: '/developer/[id]', params: { id } });

/** From one building or project to what it belongs to. */
export function DirectoryLinks({
  projectId,
  projectName,
  city,
  area,
  developerId,
  developer,
}: {
  projectId?: string;
  projectName?: string;
  city: City;
  area: string;
  developerId?: string;
  developer?: string;
}) {
  const links: { key: string; icon: IconName; text: string; onPress: () => void }[] = [
    ...(projectId && projectName
      ? [
          {
            key: 'project',
            icon: 'building' as const,
            text: projectName,
            onPress: () => router.push({ pathname: '/project/[id]', params: { id: projectId } }),
          },
        ]
      : []),
    { key: 'area', icon: 'pin', text: areaName({ city, area }), onPress: () => openPlace(city, area) },
    ...(developerId && developer
      ? [
          {
            key: 'developer',
            icon: 'briefcase' as const,
            text: developer,
            onPress: () => openDeveloper(developerId),
          },
        ]
      : []),
  ];
  return (
    <View style={styles.links}>
      {links.map((l) => (
        <Pressable key={l.key} accessibilityRole="link" onPress={l.onPress} style={styles.link}>
          <Icon name={l.icon} size={18} color={colors.primary} />
          <T weight="semi" size={14} color={colors.primary} style={{ flexShrink: 1 }}>
            {l.text}
          </T>
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 68,
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  icon: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.mint,
  },
  links: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  link: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 44,
    maxWidth: '100%',
    paddingHorizontal: 14,
    borderRadius: 22,
    backgroundColor: colors.mint,
  },
});
