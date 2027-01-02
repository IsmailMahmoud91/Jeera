import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { DirectoryList, buildingsByPlace, projectsByArea } from '@/components/DirectoryList';
import type { Row } from '@/components/DirectoryList';
import { matchesChoice } from '@/components/SearchPicker';
import { SearchBox } from '@/components/SearchBox';
import { Segments } from '@/components/Segments';
import { BackLink, Button, T } from '@/components/ui';
import { api } from '@/data/api';
import { CITIES, areaName } from '@/data/types';
import type { AreaSummary, Building, Project } from '@/data/types';
import { colors } from '@/theme';

type Tab = 'areas' | 'buildings' | 'projects' | 'districts';

/** Everything in one city, or in one area of it. */
export default function PlaceScreen() {
  const params = useLocalSearchParams<{ city: string; area?: string; number?: string; structure?: string }>();
  const city = CITIES.find((c) => c === params.city) ?? CITIES[0];
  const area = params.area || undefined;
  const [areas, setAreas] = useState<AreaSummary[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [buildings, setBuildings] = useState<Building[]>([]);
  const [state, setState] = useState<'loading' | 'ready' | 'failed'>('loading');
  const [picked, setPicked] = useState<Tab | null>(null);
  const [text, setText] = useState('');

  const load = useCallback(() => {
    let alive = true;
    Promise.all([
      area ? Promise.resolve(null) : api.getDirectory(),
      api.searchProjects('', { city, area }, 600),
      api.searchBuildings('', { city, area }),
    ])
      .then(([directory, page, found]) => {
        if (!alive) return;
        setAreas(directory ? directory.areas.filter((a) => a.city === city && a.compounds + a.districts + a.buildings > 0) : []);
        setProjects(page.projects);
        setBuildings(found);
        setState('ready');
      })
      .catch(() => alive && setState((s) => (s === 'ready' ? s : 'failed')));
    return () => {
      alive = false;
    };
  }, [city, area]);
  useFocusEffect(load);

  const keep = (name: string, nameEn?: string) => !text.trim() || matchesChoice({ id: '', name, nameEn }, text);
  const compounds = projects.filter((p) => p.kind === 'compound' && keep(p.nameAr, `${p.name} ${p.developer}`));
  // An ordinary area is entered through the button below, not listed inside itself.
  const whole = area ? projects.find((p) => p.needsStreet) : undefined;
  const districts = projects.filter((p) => p.kind === 'standalone' && !p.needsStreet && keep(p.nameAr));
  const shownAreas = areas.filter((a) => keep(areaName(a)));
  const shownBuildings = buildings.filter((b) => keep(`${b.buildingLabel} ${b.place} ${b.subtitle}`));

  const tabs: { key: Tab; label: string; count: number }[] = [
    ...(area ? [] : [{ key: 'areas' as const, label: 'المناطق', count: shownAreas.length }]),
    { key: 'buildings', label: 'العماير', count: shownBuildings.length },
    { key: 'projects', label: 'المشاريع', count: compounds.length },
    ...(projects.some((p) => p.kind === 'standalone' && !p.needsStreet)
      ? [{ key: 'districts' as const, label: 'الأحياء', count: districts.length }]
      : []),
  ];
  const tab = picked ?? tabs.find((t) => t.count > 0)?.key ?? tabs[0].key;

  const rows: Record<Tab, Row[]> = {
    areas: shownAreas.map((a) => ({ type: 'area', key: a.area, area: a, showCity: false })),
    buildings: buildingsByPlace(shownBuildings),
    // Inside one area every compound shares the heading, so only a whole city needs them.
    projects: projectsByArea(compounds, buildings).filter((r) => !area || r.type !== 'heading'),
    districts: projectsByArea(districts, buildings).filter((r) => !area || r.type !== 'heading'),
  };

  return (
    <SafeAreaView style={styles.safe}>
      <DirectoryList
        rows={state === 'loading' ? null : rows[tab]}
        asked={{ number: params.number, structure: params.structure }}
        header={
          <View style={{ gap: 14 }}>
            <BackLink />
            <View style={{ gap: 2 }}>
              <T weight="bold" size={26}>
                {area ? areaName({ city, area }) : city}
              </T>
              {area ? <T color={colors.muted}>{city}</T> : null}
            </View>
            {whole ? (
              <Button
                label={`افتح عمارتك في ${areaName({ city, area: area ?? '' })}`}
                onPress={() =>
                  router.push({
                    pathname: '/project/[id]',
                    params: { id: whole.id, number: params.number ?? '', structure: params.structure ?? '' },
                  })
                }
              />
            ) : null}
            <View style={{ flexDirection: 'row' }}>
              <SearchBox label="دوّر جوه الصفحة دي" placeholder="دوّر هنا" value={text} onChange={setText} />
            </View>
            <Segments items={tabs} value={tab} onChange={setPicked} />
          </View>
        }
        empty={
          state === 'failed'
            ? { title: 'ما قدرناش نحمّل الصفحة', text: 'اتأكد من النت وجرّب تاني.', action: { label: 'جرّب تاني', onPress: load } }
            : text.trim()
              ? { title: 'مفيش حاجة بالاسم ده هنا', text: 'جرّب اسم تاني أو تاب تاني.' }
              : tab === 'buildings'
                ? { title: 'لسه محدش فتح عمارة هنا', text: 'اختار مشروعك أو حيّك واكتب رقم عمارتك، وتبقى أول واحد.' }
                : { title: 'لسه مفيش حاجة هنا', text: 'بنزوّد البيانات باستمرار.' }
        }
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg, direction: 'rtl' },
});
