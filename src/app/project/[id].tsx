import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BuildingCard } from '@/components/BuildingCard';
import { DirectoryList } from '@/components/DirectoryList';
import type { Row } from '@/components/DirectoryList';
import { DirectoryLinks } from '@/components/DirectoryRow';
import { PROJECT_STATUS } from '@/components/ProjectCard';
import { SearchBox } from '@/components/SearchBox';
import { SearchPicker } from '@/components/SearchPicker';
import { BackLink, Button, Card, Chip, Field, Loading, Screen, T } from '@/components/ui';
import { api } from '@/data/api';
import { buildingKey, looseNumber, normalize } from '@/data/normalize';
import { KIND_LABEL, STRUCTURES, ltr, toBuildingNames } from '@/data/types';
import type { Building, BuildingStatus, Developer, Project, Structure } from '@/data/types';
import { colors, toArabicDigits } from '@/theme';

const STRUCTURE_WORD = /^(عمارة|عماره|مبنى|فيلا|برج)\s+/;
const numberOf = (b: Building) => b.buildingLabel.replace(STRUCTURE_WORD, '');

/**
 * One compound or district: every building already added, found by number, and one place to
 * add a missing one. What is typed is checked against what is there before anything is added.
 */
export default function ProjectScreen() {
  const params = useLocalSearchParams<{ id: string; number?: string; structure?: string }>();
  const { id } = params;
  const [project, setProject] = useState<Project | null | undefined>(undefined);
  const [buildings, setBuildings] = useState<Building[]>([]);
  const [text, setText] = useState(params.number ? toArabicDigits(params.number) : '');
  const [adding, setAdding] = useState(false);
  const [structure, setStructure] = useState<Structure>(STRUCTURES.find((s) => s === params.structure) ?? 'عمارة');
  const [number, setNumber] = useState('');
  const [street, setStreet] = useState('');
  const [status, setStatus] = useState<BuildingStatus | undefined>(undefined);
  const [developers, setDevelopers] = useState<Developer[]>([]);
  const [developerId, setDeveloperId] = useState<string | undefined>(undefined);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);

  useEffect(() => {
    api
      .listDevelopers()
      .then(setDevelopers)
      .catch(() => undefined);
  }, []);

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

  const openPage = (buildingId: string) => router.push({ pathname: '/building/[id]', params: { id: buildingId } });

  // ---- what is already here
  const typed = text.trim();
  const typedStructure = STRUCTURES.find((s) => normalize(typed).startsWith(`${normalize(s)} `));
  const typedNumber = typed.replace(STRUCTURE_WORD, '');
  const shown = buildings
    .filter((b) => {
      if (!typed) return true;
      const key = buildingKey(typedNumber);
      return (
        buildingKey(`${b.buildingLabel} ${project.needsStreet ? b.place : ''}`).includes(key) ||
        looseNumber(numberOf(b)) === looseNumber(typedNumber)
      );
    })
    .sort(
      (a, b) =>
        b.members - a.members || a.buildingLabel.localeCompare(b.buildingLabel, 'ar', { numeric: true }),
    );
  // In an ordinary area the same number exists in every street, so only the full form can tell.
  const found =
    typed && !project.needsStreet
      ? buildings.filter((b) => looseNumber(numberOf(b)) === looseNumber(typedNumber))
      : [];

  // ---- what is about to be added
  const names = toBuildingNames(project, { structure, number, street });
  const existing = names
    ? buildings.find(
        (b) =>
          buildingKey(b.buildingLabel) === buildingKey(names.label) &&
          (!project.needsStreet || buildingKey(b.place) === buildingKey(names.place)),
      )
    : undefined;
  const asksStatus = project.status !== 'delivered' && project.status !== 'under_construction';

  const startAdding = () => {
    setStructure(typedStructure ?? structure);
    setNumber(/\d|[٠-٩]/.test(typedNumber) ? typedNumber : '');
    setAdding(true);
  };

  const add = async () => {
    if (!names || busy) return;
    if (existing) return openPage(existing.id);
    setBusy(true);
    setError(false);
    try {
      // The server checks again, so two neighbours adding at the same moment get one building.
      const buildingId = await api.openBuilding({ projectId: project.id, structure, number, street, status, developerId });
      setAdding(false);
      openPage(buildingId);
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

  const rows: Row[] = shown.length
    ? [
        {
          type: 'heading',
          key: 'count',
          text: found.length
            ? 'موجودة على جيرة'
            : `${typed ? 'عماير شبه اللي كتبته' : 'العماير المضافة'} · ${toArabicDigits(shown.length)}`,
        },
        ...shown.map((building): Row => ({
          type: 'building',
          key: building.id,
          building,
          // Inside a street area the street is what tells two buildings apart.
          under: project.needsStreet ? undefined : 'place',
        })),
      ]
    : [];

  const form = (
    <Card style={{ gap: 14 }}>
      <T weight="bold" size={18}>
        ضيف عمارتك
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
      {existing ? (
        <View style={{ gap: 10 }}>
          <T weight="semi" color={colors.primary}>
            العمارة دي موجودة قبل كده، مش محتاج تضيفها.
          </T>
          <BuildingCard building={existing} onPress={() => openPage(existing.id)} />
        </View>
      ) : (
        <>
          {asksStatus ? (
            <View style={{ gap: 6 }}>
              <T weight="semi" size={13}>
                الحالة (اختياري)
              </T>
              <View style={styles.chips}>
                {(['delivered', 'under_construction'] as const).map((s) => (
                  <Chip
                    key={s}
                    label={s === 'delivered' ? 'متسلّمة' : 'تحت الإنشاء'}
                    selected={status === s}
                    onPress={() => setStatus(status === s ? undefined : s)}
                  />
                ))}
              </View>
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
                  const added = await api.suggestDeveloper(name);
                  setDevelopers((all) =>
                    all.some((d) => d.id === added) ? all : [...all, { id: added, name, nameEn: name }],
                  );
                  setDeveloperId(added);
                }}
              />
            </View>
          ) : null}
          {error ? (
            <T size={13} color={colors.danger}>
              العمارة ما اتضافتش. اتأكد من الرقم والنت وجرّب تاني.
            </T>
          ) : null}
          <Button label={names ? `ضيف ${names.label}` : 'ضيف العمارة'} onPress={add} disabled={!names || busy} />
        </>
      )}
      <Button label="إلغاء" variant="secondary" onPress={() => setAdding(false)} />
    </Card>
  );

  return (
    <SafeAreaView style={styles.safe}>
      <DirectoryList
        rows={adding ? [] : rows}
        header={
          <View style={{ gap: 14 }}>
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
            {adding ? (
              form
            ) : (
              <>
                <View style={{ flexDirection: 'row' }}>
                  <SearchBox
                    label="دوّر على رقم العمارة"
                    placeholder={project.needsStreet ? 'اسم الشارع أو رقم العمارة' : 'اكتب رقم عمارتك'}
                    value={text}
                    onChange={setText}
                  />
                </View>
                {typed && !found.length ? (
                  <Card style={{ gap: 10 }}>
                    <T weight="semi">
                      {project.needsStreet
                        ? 'عمارتك مش في اللي تحت؟'
                        : `رقم ${toArabicDigits(typedNumber)} مش مضاف هنا لسه`}
                    </T>
                    <Button label="ضيف العمارة" onPress={startAdding} />
                  </Card>
                ) : null}
              </>
            )}
          </View>
        }
        footer={
          !adding && (!typed || found.length) ? (
            <Card style={{ gap: 10 }}>
              <T weight="semi">{found.length ? 'مش دي عمارتك؟' : 'عمارتك مش موجودة؟'}</T>
              <Button label="ضيف عمارة جديدة" variant="secondary" onPress={startAdding} />
            </Card>
          ) : undefined
        }
        empty={
          adding || typed
            ? null
            : { title: 'لسه مفيش عماير مضافة هنا', text: 'اكتب رقم عمارتك وضيفها، وتبقى أول واحد.' }
        }
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg, direction: 'rtl' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
});
