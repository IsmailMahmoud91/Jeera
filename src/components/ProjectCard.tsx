import { Pressable, StyleSheet, View } from 'react-native';

import { Icon } from '@/components/Icon';
import { T } from '@/components/ui';
import { locationLine, ltr } from '@/data/types';
import type { Project } from '@/data/types';
import { colors, radius, toArabicDigits } from '@/theme';

export const PROJECT_STATUS: Record<NonNullable<Project['status']>, string> = {
  delivered: 'متسلّم',
  partial: 'متسلّم جزئيًا',
  under_construction: 'تحت الإنشاء',
};

/** A compound or a district: the step before a person's own building. */
export function ProjectCard({
  project,
  buildings = 0,
  onPress,
}: {
  project: Project;
  /** How many of its buildings are in the app, when the page knows. */
  buildings?: number;
  onPress: () => void;
}) {
  const facts = [
    // An area that stands for itself would only repeat its own name.
    project.area === project.nameAr ? project.city : locationLine(project),
    project.status ? PROJECT_STATUS[project.status] : null,
    buildings ? `العماير:\u00A0${toArabicDigits(buildings)}` : null,
  ].filter(Boolean);
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.card, pressed && { opacity: 0.85 }]}
    >
      <View style={[styles.icon, project.kind === 'compound' && styles.iconCompound]}>
        <Icon
          name={project.kind === 'compound' ? 'building' : 'people'}
          size={24}
          color={project.kind === 'compound' ? colors.onPrimary : colors.primary}
        />
      </View>
      <View style={styles.body}>
        <T weight="semi" size={16}>
          {project.nameAr}
        </T>
        {project.name !== project.nameAr ? (
          <T size={13} color={colors.muted}>
            {ltr(project.name)}
          </T>
        ) : null}
        <T size={13} color={colors.muted}>
          {facts.join(' · ')}
        </T>
        {project.developer ? (
          <T size={13} color={colors.muted}>
            {`المطوّر: ${project.developer}`}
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
  icon: {
    width: 52,
    height: 52,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.mint,
  },
  iconCompound: { backgroundColor: colors.primary },
  body: { flex: 1, minWidth: 0, gap: 3 },
});
