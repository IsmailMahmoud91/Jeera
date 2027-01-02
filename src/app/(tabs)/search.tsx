import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { DirectoryList, areaFacts, buildingRows, projectRows } from '@/components/DirectoryList';
import type { Row } from '@/components/DirectoryList';
import { Icon } from '@/components/Icon';
import { Logo } from '@/components/Logo';
import { SearchBox } from '@/components/SearchBox';
import { SearchPicker, matchesChoice } from '@/components/SearchPicker';
import { Segments } from '@/components/Segments';
import { UpdateBanner } from '@/components/UpdateBanner';
import { Button, Notice, OptionRow, T } from '@/components/ui';
import { api } from '@/data/api';
import { normalize, searchWords, splitBuildingQuery } from '@/data/normalize';
import { CITIES, CITY_AREAS, KIND_LABEL, areaName } from '@/data/types';
import type { Building, BuildingKind, City, Developer, Directory, ProjectPage } from '@/data/types';
import { usePendingInvite } from '@/state/createDraft';
import { colors, radius, toArabicDigits } from '@/theme';

const KINDS = Object.keys(KIND_LABEL) as BuildingKind[];
const PAGE = 40;
const NO_PROJECTS: ProjectPage = { projects: [], total: 0 };

type Filters = { kind?: BuildingKind; city?: City; area?: string; developerId?: string };
type Tab = 'areas' | 'projects' | 'developers' | 'buildings';
interface Found {
  compounds: ProjectPage;
  districts: ProjectPage;
  buildings: Building[];
}

/** Home: the whole directory in four tabs. Typing or filtering narrows every tab at once. */
export default function Home() {
  const pendingInvite = usePendingInvite();
  const [query, setQuery] = useState('');
  const [filters, setFilters] = useState<Filters>({});
  const [sheetOpen, setSheetOpen] = useState(false);
  const [directory, setDirectory] = useState<Directory>({ areas: [], developers: [] });
  const [found, setFound] = useState<Found | null>(null);
  const [limit, setLimit] = useState(PAGE);
  const [tick, setTick] = useState(0);
  const [failed, setFailed] = useState(false);
  const [picked, setPicked] = useState<{ tab: Tab; query: string } | null>(null);
  const { kind, city, area, developerId } = filters;
  const filtered = Boolean(kind || city || developerId);
  const typed = query.trim() !== '';

  // Re-run when coming back to the tab, so a building the user just added shows up.
  useFocusEffect(useCallback(() => setTick((t) => t + 1), []));

  useEffect(() => {
    let alive = true;
    api
      .getDirectory()
      .then((d) => alive && setDirectory(d))
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [tick]);

  useEffect(() => {
    let alive = true;
    const wanted = { kind, city, area, developerId };
    const projects = (k: BuildingKind) =>
      kind && kind !== k ? Promise.resolve(NO_PROJECTS) : api.searchProjects(query, { ...wanted, kind: k }, limit);
    Promise.all([projects('compound'), projects('standalone'), api.searchBuildings(query, wanted)])
      .then(([compounds, districts, buildings]) => {
        if (!alive) return;
        setFound({ compounds, districts, buildings });
        setFailed(false);
        // Zero here means a compound or an area is missing from our data.
        api.noteSearch(query, wanted, compounds.total + districts.total + buildings.length);
      })
      .catch(() => {
        if (!alive) return;
        setFound({ compounds: NO_PROJECTS, districts: NO_PROJECTS, buildings: [] });
        setFailed(true);
      });
    return () => {
      alive = false;
    };
  }, [query, kind, city, area, developerId, limit, tick]);

  const search = (text: string) => {
    setQuery(text);
    setLimit(PAGE);
  };
  const filter = (next: Filters) => {
    setFilters(next);
    setLimit(PAGE);
  };
  const clear = () => {
    search('');
    filter({});
  };

  // "عمارة ١٢ ميفيدا": the number goes along to the page where the building is opened.
  const asked = useMemo(() => splitBuildingQuery(query), [query]);

  const areas = useMemo(() => {
    const words = asked.withoutNumber.length ? asked.withoutNumber : searchWords(query);
    return directory.areas.filter((a) => {
      if (a.compounds + a.districts + a.buildings === 0) return false;
      if (kind === 'compound' || developerId) return false;
      if (city && a.city !== city) return false;
      if (area && a.area !== area) return false;
      const hay = normalize(`${areaName(a)} ${a.city}`);
      return !typed || words.every((w) => hay.includes(w));
    });
  }, [directory, asked, query, typed, kind, city, area, developerId]);
  // Companies with the most in the app first; within a tie, by name.
  const developers = useMemo(
    () =>
      directory.developers
        .filter((d) => !typed || matchesChoice(d, query))
        .sort((a, b) => b.projects + b.buildings - (a.projects + a.buildings)),
    [directory, typed, query],
  );

  const rows = useMemo<Record<Tab, Row[]> | null>(() => {
    if (!found) return null;
    const more = (page: ProjectPage): Row[] =>
      page.total > page.projects.length
        ? [
            {
              type: 'more',
              key: 'more',
              text: `اعرض كمان · باقي ${toArabicDigits(page.total - page.projects.length)}`,
              onPress: () => setLimit((l) => l + PAGE),
            },
          ]
        : [];
    const cities: Row[] = CITIES.map((c) => {
      const inside = directory.areas.filter((a) => a.city === c);
      const sum = (key: 'compounds' | 'buildings') => inside.reduce((n, a) => n + a[key], 0);
      const facts = areaFacts({ compounds: sum('compounds'), districts: 0, buildings: sum('buildings') });
      const areaCount = inside.filter((a) => a.compounds + a.districts + a.buildings > 0).length;
      return {
        type: 'city',
        key: c,
        city: c,
        facts: [`المناطق:\u00A0${toArabicDigits(areaCount)}`, facts].filter(Boolean).join(' · '),
      };
    });
    // A district named after its own area is already listed as that area.
    const districts = found.districts.projects.filter((p) => !p.needsStreet);
    return {
      areas:
        typed || filtered
          ? [
              ...areas.map((a): Row => ({ type: 'area', key: `${a.city}/${a.area}`, area: a, showCity: true })),
              ...(districts.length
                ? [{ type: 'heading', key: 'districts', text: 'أحياء' } as const, ...projectRows(districts)]
                : []),
            ]
          : cities,
      projects: [...projectRows(found.compounds.projects), ...more(found.compounds)],
      developers: developers.map((developer) => ({ type: 'developer', key: developer.id, developer })),
      buildings: buildingRows(found.buildings),
    };
  }, [found, directory, areas, developers, typed, filtered]);

  const tabs: { key: Tab; label: string; count?: number }[] = [
    {
      key: 'areas',
      label: 'المناطق',
      count: found
        ? areas.length + (typed || filtered ? found.districts.projects.filter((p) => !p.needsStreet).length : 0)
        : undefined,
    },
    { key: 'projects', label: 'المشاريع', count: found?.compounds.total },
    // A filter describes a building, not a company.
    ...(filtered ? [] : [{ key: 'developers' as const, label: 'المطورين', count: developers.length }]),
    { key: 'buildings', label: 'العماير', count: found?.buildings.length },
  ];
  const countOf = (key: Tab) => tabs.find((t) => t.key === key)?.count ?? 0;
  // Where a search lands by itself: a typed number is a building, an area's exact name is that area.
  const exactArea = typed && areas.some((a) => normalize(a.area) === normalize(query));
  const order: Tab[] =
    asked.number && countOf('buildings')
      ? ['buildings']
      : exactArea || !(typed || filtered)
        ? ['areas']
        : ['projects', 'areas', 'developers', 'buildings'];
  const tab: Tab =
    picked && tabs.some((t) => t.key === picked.tab) && (picked.query === query || countOf(picked.tab) > 0)
      ? picked.tab
      : (order.find((k) => countOf(k) > 0) ?? 'areas');

  const developer = directory.developers.find((d) => d.id === developerId);
  const active = [
    kind ? { label: KIND_LABEL[kind], remove: () => filter({ ...filters, kind: undefined }) } : null,
    city ? { label: city, remove: () => filter({ ...filters, city: undefined, area: undefined }) } : null,
    area ? { label: area, remove: () => filter({ ...filters, area: undefined }) } : null,
    developer
      ? { label: `المطوّر: ${developer.name}`, remove: () => filter({ ...filters, developerId: undefined }) }
      : null,
  ].filter((f) => f !== null);

  return (
    <SafeAreaView edges={['top']} style={styles.safe}>
      <DirectoryList
        rows={rows && rows[tab]}
        asked={asked}
        header={
          <View style={{ gap: 14 }}>
            <UpdateBanner />
            {pendingInvite ? (
              <Notice>معاك رابط مجموعة واتساب جاهز. افتح «لوحة المشرف» لعمارتك من «مجموعاتي»، والرابط هيتحط لوحده.</Notice>
            ) : null}
            <View style={styles.brand}>
              <Logo size={32} />
              <T weight="bold" size={22} color={colors.primary}>
                جيرة
              </T>
            </View>
            <View style={styles.searchRow}>
              <SearchBox
                label="اسم المشروع، المطوّر، المنطقة أو رقم العمارة"
                placeholder="مثال: بيت الوطن، بالم هيلز"
                value={query}
                onChange={search}
              />
              <Pressable
                accessibilityRole="button"
                onPress={() => setSheetOpen(true)}
                style={[styles.filterButton, active.length ? styles.filterOn : null]}
              >
                <Icon name="filter" size={20} color={active.length ? colors.onPrimary : colors.primary} />
                <T weight="semi" size={15} color={active.length ? colors.onPrimary : colors.primary}>
                  {active.length ? `تصفية · ${toArabicDigits(active.length)}` : 'تصفية'}
                </T>
              </Pressable>
            </View>
            {active.length ? (
              <View style={styles.chips}>
                {active.map((f) => (
                  <Pressable
                    key={f.label}
                    accessibilityRole="button"
                    accessibilityLabel={`شيل ${f.label} من التصفية`}
                    onPress={f.remove}
                    style={styles.activeChip}
                  >
                    <T weight="semi" size={14} color={colors.primary}>
                      {f.label}
                    </T>
                    <Icon name="close" size={16} color={colors.primary} />
                  </Pressable>
                ))}
              </View>
            ) : null}
            <Segments items={tabs} value={tab} onChange={(key) => setPicked({ tab: key, query })} />
          </View>
        }
        empty={
          failed
            ? {
                title: 'ما قدرناش نجيب البيانات',
                text: 'اتأكد من النت وجرّب تاني.',
                action: { label: 'جرّب تاني', onPress: () => setTick((t) => t + 1) },
              }
            : {
                title: 'مش لاقيين حاجة بالاسم ده',
                text: 'جرّب اسم تاني أو غيّر التصفية. ولو عمارتك مش موجودة، ضيفها.',
                action: { label: 'ابدأ من الأول', onPress: clear },
              }
        }
        footer={
          <Pressable accessibilityRole="button" onPress={() => router.push('/add-building')} style={styles.add}>
            <Icon name="plus" size={20} color={colors.primary} />
            <T weight="semi" size={15} color={colors.primary}>
              مش لاقي مشروعك أو منطقتك؟ ضيف عمارتك
            </T>
          </Pressable>
        }
      />
      <FilterSheet
        open={sheetOpen}
        value={filters}
        developers={directory.developers}
        onClose={() => setSheetOpen(false)}
        onApply={(next) => {
          filter(next);
          setSheetOpen(false);
        }}
      />
    </SafeAreaView>
  );
}

/** Kind, city and area in one place, so the search screen itself stays a box and a list. */
function FilterSheet({
  open,
  value,
  developers,
  onClose,
  onApply,
}: {
  open: boolean;
  value: Filters;
  developers: Developer[];
  onClose: () => void;
  onApply: (next: Filters) => void;
}) {
  const [draft, setDraft] = useState<Filters>(value);
  // Start from what is applied every time the sheet opens.
  useEffect(() => {
    if (open) setDraft(value);
  }, [open, value]);

  return (
    <Modal visible={open} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <Pressable accessibilityLabel="اقفل التصفية" style={StyleSheet.absoluteFill} onPress={onClose} />
        <View style={styles.sheet}>
          <View style={styles.grabber} />
          <T weight="bold" size={22}>
            تصفية النتايج
          </T>
          <ScrollView
            contentContainerStyle={{ gap: 10 }}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
          >
            <T weight="semi" size={13} color={colors.muted}>
              المدينة
            </T>
            <View style={styles.grid}>
              <OptionRow
                label="كل المدن"
                selected={!draft.city}
                onPress={() => setDraft({ ...draft, city: undefined, area: undefined })}
                style={styles.half}
              />
              {CITIES.map((c) => (
                <OptionRow
                  key={c}
                  label={c}
                  selected={draft.city === c}
                  // An area only exists inside its city, so picking another city clears it.
                  onPress={() => setDraft({ ...draft, city: c, area: undefined })}
                  style={styles.half}
                />
              ))}
            </View>
            {draft.city ? (
              <>
                <T weight="semi" size={13} color={colors.muted}>
                  {`المنطقة في ${draft.city}`}
                </T>
                <SearchPicker
                  key={draft.city}
                  choices={CITY_AREAS[draft.city].map((a) => ({ id: a, name: a }))}
                  value={draft.area}
                  onChange={(a) => setDraft({ ...draft, area: a })}
                  noneLabel="كل المناطق"
                  label="دوّر على منطقة"
                  placeholder="اكتب اسم المنطقة"
                />
              </>
            ) : null}
            <T weight="semi" size={13} color={colors.muted}>
              النوع
            </T>
            <View style={styles.grid}>
              <OptionRow
                label="الكل"
                selected={!draft.kind}
                onPress={() => setDraft({ ...draft, kind: undefined })}
                style={styles.half}
              />
              {KINDS.map((k) => (
                <OptionRow
                  key={k}
                  label={KIND_LABEL[k]}
                  selected={draft.kind === k}
                  onPress={() => setDraft({ ...draft, kind: k })}
                  style={styles.half}
                />
              ))}
            </View>
            {developers.length ? (
              <>
                <T weight="semi" size={13} color={colors.muted}>
                  المطوّر العقاري
                </T>
                <SearchPicker
                  choices={developers}
                  value={draft.developerId}
                  onChange={(id) => setDraft({ ...draft, developerId: id })}
                  noneLabel="كل المطوّرين"
                  label="دوّر على مطوّر"
                  placeholder="اكتب اسم المطوّر، مثال: بالم هيلز"
                />
              </>
            ) : null}
          </ScrollView>
          <Button label="اعرض النتايج" onPress={() => onApply(draft)} />
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg, direction: 'rtl' },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  searchRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  filterButton: {
    height: 54,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    borderRadius: radius.md,
    borderWidth: 1.5,
    borderColor: colors.primary,
    backgroundColor: colors.surface,
  },
  filterOn: { backgroundColor: colors.primary },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  activeChip: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    borderRadius: 22,
    backgroundColor: colors.mint,
  },
  add: {
    marginTop: 8,
    minHeight: 52,
    paddingHorizontal: 16,
    borderRadius: radius.md,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: colors.dashed,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  backdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(28, 25, 64, 0.4)', direction: 'rtl' },
  sheet: {
    maxHeight: '88%',
    gap: 14,
    padding: 20,
    paddingTop: 10,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    backgroundColor: colors.surface,
  },
  grabber: { alignSelf: 'center', width: 44, height: 5, borderRadius: 3, backgroundColor: colors.border },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  half: { flexBasis: '47%', flexGrow: 1 },
});
