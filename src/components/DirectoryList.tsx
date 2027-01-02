import { router } from 'expo-router';
import type { ReactElement } from 'react';
import { ActivityIndicator, FlatList, StyleSheet, View } from 'react-native';

import { BuildingCard } from '@/components/BuildingCard';
import type { IconName } from '@/components/Icon';
import { DirectoryRow, openDeveloper, openPlace } from '@/components/DirectoryRow';
import { ProjectCard } from '@/components/ProjectCard';
import { Button, T } from '@/components/ui';
import { OTHER_AREA, areaName, ltr } from '@/data/types';
import type { AreaSummary, Building, City, DeveloperSummary, Project } from '@/data/types';
import { colors, radius, toArabicDigits } from '@/theme';

/** A building number typed in the search, carried to where the building can be opened. */
export type Asked = { number?: string; structure?: string };

export type Row =
  | { type: 'heading'; key: string; text: string }
  | { type: 'city'; key: string; city: City; facts: string }
  | { type: 'area'; key: string; area: AreaSummary; showCity: boolean }
  | { type: 'developer'; key: string; developer: DeveloperSummary }
  | { type: 'project'; key: string; project: Project; buildings?: number }
  | { type: 'building'; key: string; building: Building; under?: 'place' | 'place and developer' }
  | { type: 'link'; key: string; icon: IconName; title: string; hint?: string; facts: string; onPress: () => void }
  | { type: 'more'; key: string; text: string; onPress: () => void };

export const counts = (parts: [label: string, n: number][]) =>
  parts
    .filter(([, n]) => n > 0)
    .map(([label, n]) => `${label}:\u00A0${toArabicDigits(n)}`)
    .join(' · ');

export const areaFacts = (a: Pick<AreaSummary, 'compounds' | 'districts' | 'buildings'>) =>
  counts([
    ['المشاريع', a.compounds],
    // One district is the area itself, which says nothing new.
    ['الأحياء', a.districts > 1 ? a.districts : 0],
    ['العماير', a.buildings],
  ]);

const byMembers = (a: Building, b: Building) =>
  b.members - a.members || a.buildingLabel.localeCompare(b.buildingLabel, 'ar', { numeric: true });

const UNCONFIRMED = 'المنطقة لسه مش مؤكدة';

/** Groups under headings, the biggest first and unconfirmed areas last. */
const grouped = <X,>(list: X[], nameOf: (x: X) => string, toRow: (x: X) => Row): Row[] => {
  const groups = new Map<string, X[]>();
  for (const x of list) groups.set(nameOf(x), [...(groups.get(nameOf(x)) ?? []), x]);
  return [...groups]
    .sort((a, b) => Number(a[0].includes(UNCONFIRMED)) - Number(b[0].includes(UNCONFIRMED)) || b[1].length - a[1].length || a[0].localeCompare(b[0], 'ar'))
    .flatMap(([name, xs]): Row[] => [
      { type: 'heading', key: `h:${name}`, text: `${name} · ${toArabicDigits(xs.length)}` },
      ...xs.map(toRow),
    ]);
};

/** An area's name as a heading. Places whose area is not confirmed say so. */
export const areaHeading = (x: { city: City; area: string }) =>
  x.area === OTHER_AREA ? `${x.city}، ${UNCONFIRMED}` : `${x.area}، ${x.city}`;

const buildingRow = (building: Building): Row => ({ type: 'building', key: building.id, building });

/** Buildings under the compound or district they stand in. */
export const buildingsByPlace = (buildings: Building[], sameDeveloper = false) =>
  grouped(
    [...buildings].sort(byMembers),
    (b) => b.place,
    (b): Row => ({ type: 'building', key: b.id, building: b, under: sameDeveloper ? 'place and developer' : 'place' }),
  );

/** Compounds under their area, each with how many of its buildings are in the app. */
export const projectsByArea = (projects: Project[], buildings: Building[]) =>
  grouped(projects, areaHeading, (project) => ({
    type: 'project',
    key: project.id,
    project,
    buildings: buildings.filter((b) => b.projectId === project.id).length,
  }));

/** Buildings with a group first, then the rest under their area. */
export const buildingRows = (buildings: Building[]): Row[] => {
  const section = (key: string, text: string, list: Building[]): Row[] =>
    list.length
      ? [
          { type: 'heading', key, text: `${text} · ${toArabicDigits(list.length)}` },
          ...list.map((building): Row => ({ type: 'building', key: building.id, building })),
        ]
      : [];
  return [
    ...section('lit', 'ليها مجموعة', buildings.filter((b) => b.members > 0)),
    ...grouped(buildings.filter((b) => b.members === 0).sort(byMembers), areaHeading, buildingRow),
  ];
};

export const projectRows = (projects: Project[]): Row[] =>
  projects.map((project) => ({ type: 'project', key: project.id, project }));

/** The list under every directory page: one look for areas, developers, projects and buildings. */
export function DirectoryList({
  rows,
  header,
  footer,
  asked,
  empty,
}: {
  /** null while loading. */
  rows: Row[] | null;
  header: ReactElement;
  footer?: ReactElement;
  asked?: Asked;
  /** null when the header already says what to do. */
  empty: { title: string; text: string; action?: { label: string; onPress: () => void } } | null;
}) {
  return (
    <FlatList
      data={rows ?? []}
      keyExtractor={(row) => `${row.type}:${row.key}`}
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={styles.list}
      ListHeaderComponent={header}
      ListFooterComponent={footer}
      ListEmptyComponent={
        rows === null ? (
          <ActivityIndicator accessibilityLabel="بيحمّل" color={colors.primary} style={{ padding: 32 }} />
        ) : empty === null ? undefined : (
          <View style={styles.empty}>
            <T weight="semi" center>
              {empty.title}
            </T>
            <T size={13} color={colors.muted} center>
              {empty.text}
            </T>
            {empty.action ? (
              <Button label={empty.action.label} variant="secondary" onPress={empty.action.onPress} />
            ) : null}
          </View>
        )
      }
      renderItem={({ item }) => {
        switch (item.type) {
          case 'heading':
            return (
              <T weight="semi" size={14} style={{ marginTop: 6 }}>
                {item.text}
              </T>
            );
          case 'city':
            return <DirectoryRow icon="pin" title={item.city} facts={item.facts} onPress={() => openPlace(item.city)} />;
          case 'area':
            return (
              <DirectoryRow
                icon="pin"
                title={areaName(item.area)}
                hint={item.showCity ? item.area.city : undefined}
                facts={areaFacts(item.area)}
                onPress={() => openPlace(item.area.city, item.area.area, asked)}
              />
            );
          case 'developer':
            return (
              <DirectoryRow
                icon="briefcase"
                title={item.developer.name}
                hint={item.developer.nameEn !== item.developer.name ? ltr(item.developer.nameEn) : undefined}
                facts={
                  counts([
                    ['المشاريع', item.developer.projects],
                    ['العماير', item.developer.buildings],
                  ]) || item.developer.about
                }
                onPress={() => openDeveloper(item.developer.id)}
              />
            );
          case 'project':
            return (
              <ProjectCard
                project={item.project}
                buildings={item.buildings}
                onPress={() => {
                  // A digit that is part of the project's own name is not a building number.
                  const inName = asked?.number && `${item.project.name} ${item.project.nameAr}`.includes(asked.number);
                  router.push({
                    pathname: '/project/[id]',
                    params: {
                      id: item.project.id,
                      number: inName ? '' : (asked?.number ?? ''),
                      structure: asked?.structure ?? '',
                    },
                  });
                }}
              />
            );
          case 'building':
            return (
              <BuildingCard
                building={item.building}
                under={item.under}
                onPress={() => router.push({ pathname: '/building/[id]', params: { id: item.building.id } })}
              />
            );
          case 'link':
            return (
              <DirectoryRow icon={item.icon} title={item.title} hint={item.hint} facts={item.facts} onPress={item.onPress} />
            );
          case 'more':
            return <Button label={item.text} variant="secondary" onPress={item.onPress} />;
        }
      }}
    />
  );
}

const styles = StyleSheet.create({
  list: { padding: 20, paddingBottom: 28, gap: 10 },
  empty: {
    gap: 10,
    padding: 20,
    borderRadius: radius.lg,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: colors.dashed,
  },
});
