import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { DirectoryList, buildingsByPlace, counts, projectsByArea } from '@/components/DirectoryList';
import type { Row } from '@/components/DirectoryList';
import { SearchBox } from '@/components/SearchBox';
import { matchesChoice } from '@/components/SearchPicker';
import { Segments } from '@/components/Segments';
import { BackLink, Button, Card, T } from '@/components/ui';
import { api } from '@/data/api';
import { CITIES, CITY_AREAS, OTHER_AREA, ltr } from '@/data/types';
import type { Building, City, Developer, Project } from '@/data/types';
import { colors } from '@/theme';

type Tab = 'areas' | 'projects' | 'buildings';

/** One developer, split by area. With an area given: what they built in that area only. */
export default function DeveloperScreen() {
  const params = useLocalSearchParams<{ id: string; city?: string; area?: string }>();
  const { id } = params;
  const city = CITIES.find((c) => c === params.city);
  const area = city && params.area ? params.area : undefined;
  const [developer, setDeveloper] = useState<Developer | undefined>(undefined);
  const [projects, setProjects] = useState<Project[]>([]);
  const [buildings, setBuildings] = useState<Building[]>([]);
  const [state, setState] = useState<'loading' | 'ready' | 'failed'>('loading');
  const [picked, setTab] = useState<Tab | null>(null);
  const [text, setText] = useState('');

  const load = useCallback(() => {
    let alive = true;
    const wanted = { developerId: id, city, area };
    Promise.all([api.listDevelopers(), api.searchProjects('', wanted, 600), api.searchBuildings('', wanted)])
      .then(([all, page, found]) => {
        if (!alive) return;
        const mine = all.find((d) => d.id === id);
        setDeveloper(mine);
        // An id we do not know would otherwise read as "everything".
        setProjects(mine ? page.projects : []);
        setBuildings(mine ? found : []);
        setState('ready');
      })
      .catch(() => alive && setState((s) => (s === 'ready' ? s : 'failed')));
    return () => {
      alive = false;
    };
  }, [id, city, area]);
  useFocusEffect(load);

  const keep = (name: string, nameEn?: string) => !text.trim() || matchesChoice({ id: '', name, nameEn }, text);
  const shownProjects = projects.filter((p) => keep(`${p.nameAr} ${p.area} ${p.city}`, p.name));
  const shownBuildings = buildings.filter((b) => keep(`${b.buildingLabel} ${b.place} ${b.area} ${b.city}`));

  // Our own order of cities and areas, which starts with the ones people ask for most.
  const areas = CITIES.flatMap((c) => CITY_AREAS[c].map((a): { city: City; area: string } => ({ city: c, area: a })))
    .map((a) => {
      const inside = (x: { city: string; area: string }) => x.city === a.city && x.area === a.area;
      return { ...a, projects: shownProjects.filter(inside).length, buildings: shownBuildings.filter(inside).length };
    })
    .filter((a) => a.projects + a.buildings > 0)
    // Confirmed areas first, the ones with most in them on top.
    .sort((a, b) => Number(a.area === OTHER_AREA) - Number(b.area === OTHER_AREA) || b.projects + b.buildings - (a.projects + a.buildings));

  const tabs: { key: Tab; label: string; count: number }[] = [
    ...(area ? [] : [{ key: 'areas' as const, label: 'المناطق', count: areas.length }]),
    // Some companies build single buildings only, and some have none opened yet.
    ...(projects.length || !buildings.length
      ? [{ key: 'projects' as const, label: 'المشاريع', count: shownProjects.length }]
      : []),
    ...(buildings.length || !projects.length
      ? [{ key: 'buildings' as const, label: 'العماير', count: shownBuildings.length }]
      : []),
  ];
  // A list of one area is only an extra tap.
  const tab: Tab = picked ?? tabs.find((t) => t.count > (t.key === 'areas' ? 1 : 0))?.key ?? tabs[tabs.length - 1].key;

  const rows: Record<Tab, Row[]> = {
    areas: areas.map((a) => ({
      type: 'link',
      key: `${a.city}/${a.area}`,
      icon: 'pin',
      title: a.area === OTHER_AREA ? `${a.city}، المنطقة لسه مش مؤكدة` : a.area,
      hint: a.area === OTHER_AREA ? undefined : a.city,
      facts: counts([
        ['المشاريع', a.projects],
        ['العماير', a.buildings],
      ]),
      onPress: () => router.push({ pathname: '/developer/[id]', params: { id, city: a.city, area: a.area } }),
    })),
    projects: projectsByArea(shownProjects, buildings).filter((r) => !area || r.type !== 'heading'),
    buildings: buildingsByPlace(shownBuildings, true),
  };

  return (
    <SafeAreaView style={styles.safe}>
      <DirectoryList
        rows={state === 'loading' ? null : rows[tab]}
        header={
          <View style={{ gap: 14 }}>
            <BackLink />
            <View style={{ gap: 2 }}>
              <T weight="semi" size={13} color={colors.muted}>
                مطوّر عقاري
              </T>
              <T weight="bold" size={26}>
                {developer?.name ?? ''}
              </T>
              {area && city ? (
                <T weight="semi" color={colors.primary}>
                  {area === OTHER_AREA ? `${city}، المنطقة لسه مش مؤكدة` : `${area}، ${city}`}
                </T>
              ) : (
                <>
                  {developer ? <T color={colors.muted}>{ltr(developer.nameEn)}</T> : null}
                  {developer?.about ? <T>{developer.about}</T> : null}
                </>
              )}
            </View>
            <View style={{ flexDirection: 'row' }}>
              <SearchBox
                label="دوّر في مشاريع وعماير المطوّر ده"
                placeholder="اسم مشروع، منطقة أو رقم عمارة"
                value={text}
                onChange={setText}
              />
            </View>
            <Segments items={tabs} value={tab} onChange={setTab} />
          </View>
        }
        footer={
          developer ? (
            <Card style={{ gap: 10 }}>
              <T weight="semi">{`ساكن في عمارة أو كمبوند من ${developer.name} ومش لاقيه؟`}</T>
              <Button
                label="ضيف عمارتك"
                variant="secondary"
                onPress={() => router.push({ pathname: '/add-building', params: { developerId: id } })}
              />
            </Card>
          ) : undefined
        }
        empty={
          state === 'failed'
            ? { title: 'ما قدرناش نحمّل الصفحة', text: 'اتأكد من النت وجرّب تاني.', action: { label: 'جرّب تاني', onPress: load } }
            : text.trim()
              ? { title: 'مفيش حاجة بالاسم أو الرقم ده هنا', text: 'جرّب كلمة تانية أو تاب تاني.' }
              : tab === 'buildings'
                ? { title: 'لسه مفيش عماير مضافة للمطوّر ده', text: 'ادخل على مشروعك واكتب رقم عمارتك وضيفها.' }
                : {
                    title: 'لسه بنجمع مشاريع المطوّر ده',
                    text: 'لو ساكن في عمارة من عمايره، ضيفها من الزرار اللي تحت.',
                  }
        }
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg, direction: 'rtl' },
});
