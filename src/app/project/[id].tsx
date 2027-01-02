import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { BuildingCard } from '@/components/BuildingCard';
import { DirectoryLinks } from '@/components/DirectoryRow';
import { PROJECT_STATUS } from '@/components/ProjectCard';
import { BackLink, Button, Card, Chip, Field, Loading, Screen, T } from '@/components/ui';
import { SearchPicker } from '@/components/SearchPicker';
import { api } from '@/data/api';
import { KIND_LABEL, STRUCTURES, ltr, toBuildingNames } from '@/data/types';
import type { Building, BuildingStatus, Developer, Project, Structure } from '@/data/types';
import { colors, toArabicDigits } from '@/theme';

/** One compound or district: type your building's number and go straight to it. */
export default function ProjectScreen() {
  const params = useLocalSearchParams<{ id: string; number?: string; structure?: string }>();
  const { id } = params;
  const [project, setProject] = useState<Project | null | undefined>(undefined);
  const [buildings, setBuildings] = useState<Building[]>([]);
  const [structure, setStructure] = useState<Structure>(STRUCTURES.find((s) => s === params.structure) ?? 'عمارة');
  const [number, setNumber] = useState(params.number ? toArabicDigits(params.number) : '');
  const [street, setStreet] = useState('');
  const [status, setStatus] = useState<BuildingStatus | undefined>(undefined);
  const [developers, setDevelopers] = useState<Developer[]>([]);
  const [developerId, setDeveloperId] = useState<string | undefined>(undefined);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api
      .listDevelopers()
      .then(setDevelopers)
      .catch(() => undefined);
  }, []);
  const [error, setError] = useState(false);

  useFocusEffect(
    useCallback(() => {
      let alive = true;
      Promise.all([api.getProject(id), api.listProjectBuildings(id)])
        .then(([p, list]) => {
          if (!alive) return;
          setProject(p);
          setBuildings(list);
        })
        .catch(() => alive && setProject((current) => current ?? null));
      return () => {
        alive = false;
      };
    }, [id]),
  );

  if (project === undefined)
    return (
      <Screen>
        <Loading />
      </Screen>
    );
  if (project === null) {
    return (
      <Screen>
        <BackLink label="رجوع للبحث" />
        <T weight="bold" size={22}>
          ما قدرناش نفتح المشروع ده
        </T>
        <T color={colors.muted}>اتأكد من النت، ارجع وجرّب تاني.</T>
      </Screen>
    );
  }

  // Only ask about delivery when the project itself does not settle it.
  const asksStatus = project.status !== 'delivered' && project.status !== 'under_construction';
  const ready = toBuildingNames(project, { structure, number, street }) !== null && (!asksStatus || status);

  const open = async () => {
    if (!ready || busy) return;
    setBusy(true);
    setError(false);
    try {
      const buildingId = await api.openBuilding({
        projectId: project.id,
        structure,
        number,
        street,
        status,
        developerId,
      });
      router.push({ pathname: '/building/[id]', params: { id: buildingId } });
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  };

  const facts = [
    project.kind === 'compound' ? KIND_LABEL.compound : 'منطقة',
    project.status ? PROJECT_STATUS[project.status] : null,
  ].filter(Boolean);

  return (
    <Screen scroll style={{ gap: 16 }}>
      <BackLink />
      <View style={{ gap: 4 }}>
        <T weight="bold" size={26}>
          {project.nameAr}
        </T>
        {project.name !== project.nameAr ? <T color={colors.muted}>{ltr(project.name)}</T> : null}
        <T color={colors.muted}>{facts.join(' · ')}</T>
      </View>
      <DirectoryLinks
        city={project.city}
        area={project.area}
        developerId={project.developerId}
        developer={project.developer}
      />

      <Card style={{ gap: 14 }}>
        <T weight="bold" size={18}>
          افتح عمارتك
        </T>
        <View style={styles.chips}>
          {STRUCTURES.map((s) => (
            <Chip key={s} label={s} selected={structure === s} onPress={() => setStructure(s)} />
          ))}
        </View>
        {project.needsStreet ? (
          <Field label="اسم الشارع" value={street} onChangeText={setStreet} placeholder="مثال: شهاب" maxLength={60} />
        ) : null}
        <Field
          label={`رقم ال${structure}`}
          value={number}
          onChangeText={setNumber}
          placeholder="مثال: ١٤٢"
          maxLength={12}
        />
        {asksStatus ? (
          <View style={styles.chips}>
            <Chip label="متسلّمة" selected={status === 'delivered'} onPress={() => setStatus('delivered')} />
            <Chip
              label="تحت الإنشاء"
              selected={status === 'under_construction'}
              onPress={() => setStatus('under_construction')}
            />
          </View>
        ) : null}
        {project.kind === 'standalone' && developers.length ? (
          <View style={{ gap: 6 }}>
            <T weight="semi" size={13}>
              الشركة اللي بنت العمارة (اختياري)
            </T>
            <SearchPicker
              choices={developers}
              value={developerId}
              onChange={setDeveloperId}
              noneLabel="مش عارف"
              label="دوّر على الشركة"
              placeholder="مثال: قنديل"
              onAdd={async (name) => {
                const id = await api.suggestDeveloper(name);
                setDevelopers((all) => (all.some((d) => d.id === id) ? all : [...all, { id, name, nameEn: name }]));
                setDeveloperId(id);
              }}
            />
          </View>
        ) : null}
        {error ? (
          <T size={13} color={colors.danger}>
            ما قدرناش نفتحها. اتأكد من الرقم والنت وجرّب تاني.
          </T>
        ) : null}
        <Button label={`افتح ال${structure}`} onPress={open} disabled={!ready || busy} />
      </Card>

      {buildings.length ? (
        <View style={{ gap: 10 }}>
          <T weight="semi" size={14}>
            {`موجودين على جيرة · ${toArabicDigits(buildings.length)}`}
          </T>
          {buildings.map((b) => (
            <BuildingCard
              key={b.id}
              building={b}
              onPress={() => router.push({ pathname: '/building/[id]', params: { id: b.id } })}
            />
          ))}
        </View>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
});
