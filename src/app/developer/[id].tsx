import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { DirectoryList, buildingRows } from '@/components/DirectoryList';
import type { Row } from '@/components/DirectoryList';
import { Segments } from '@/components/Segments';
import { BackLink, Button, Card, T } from '@/components/ui';
import { api } from '@/data/api';
import { CITIES, ltr } from '@/data/types';
import type { Building, Developer, Project } from '@/data/types';
import { colors, toArabicDigits } from '@/theme';

type Tab = 'projects' | 'buildings';

/** One developer: every project we know they built, by city, and the buildings opened in them. */
export default function DeveloperScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [developer, setDeveloper] = useState<Developer | undefined>(undefined);
  const [projects, setProjects] = useState<Project[]>([]);
  const [buildings, setBuildings] = useState<Building[]>([]);
  const [state, setState] = useState<'loading' | 'ready' | 'failed'>('loading');
  const [picked, setTab] = useState<Tab | null>(null);

  const load = useCallback(() => {
    let alive = true;
    Promise.all([
      api.listDevelopers(),
      api.searchProjects('', { developerId: id }, 300),
      api.searchBuildings('', { developerId: id }),
    ])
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
  }, [id]);
  useFocusEffect(load);

  // Some companies build single buildings only: open on what there is.
  const tab: Tab = picked ?? (projects.length === 0 && buildings.length > 0 ? 'buildings' : 'projects');

  const byCity = CITIES.flatMap((city): Row[] => {
    const here = projects.filter((p) => p.city === city);
    return here.length
      ? [
          { type: 'heading', key: city, text: `${city} · ${toArabicDigits(here.length)}` },
          ...here.map((project): Row => ({ type: 'project', key: project.id, project })),
        ]
      : [];
  });

  return (
    <SafeAreaView style={styles.safe}>
      <DirectoryList
        rows={state === 'loading' ? null : tab === 'projects' ? byCity : buildingRows(buildings)}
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
              {developer ? <T color={colors.muted}>{ltr(developer.nameEn)}</T> : null}
              {developer?.about ? <T>{developer.about}</T> : null}
            </View>
            <Segments
              items={[
                { key: 'projects', label: 'المشاريع', count: projects.length },
                { key: 'buildings', label: 'العماير', count: buildings.length },
              ]}
              value={tab}
              onChange={setTab}
            />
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
            : tab === 'buildings'
              ? { title: 'لسه محدش فتح عمارة عند المطوّر ده', text: 'اختار مشروعك واكتب رقم عمارتك، وتبقى أول واحد.' }
              : {
                  title: 'لسه بنجمع مشاريع المطوّر ده',
                  text: 'لو ساكن في عمارة من عمايره، دوّر على منطقتك وافتح عمارتك واختار اسمه.',
                }
        }
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg, direction: 'rtl' },
});
