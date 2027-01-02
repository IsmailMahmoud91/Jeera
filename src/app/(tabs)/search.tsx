import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { FlatList, Modal, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BuildingCard } from '@/components/BuildingCard';
import { DeveloperPicker, matchesDeveloper } from '@/components/DeveloperPicker';
import { Icon } from '@/components/Icon';
import { Logo } from '@/components/Logo';
import { UpdateBanner } from '@/components/UpdateBanner';
import { Button, Notice, OptionRow, T } from '@/components/ui';
import { api } from '@/data/api';
import { CITIES, CITY_AREAS, KIND_LABEL } from '@/data/types';
import type { Building, BuildingKind, City, Developer } from '@/data/types';
import { usePendingInvite } from '@/state/createDraft';
import { colors, fonts, radius, toArabicDigits } from '@/theme';

const KINDS = Object.keys(KIND_LABEL) as BuildingKind[];

type Filters = { kind?: BuildingKind; city?: City; area?: string; developerId?: string };
type Row = { type: 'heading'; key: string; text: string } | { type: 'building'; key: string; building: Building };

export default function Search() {
  const pendingInvite = usePendingInvite();
  const [query, setQuery] = useState('');
  const [filters, setFilters] = useState<Filters>({});
  const [sheetOpen, setSheetOpen] = useState(false);
  const [results, setResults] = useState<Building[] | null>(null);
  const [tick, setTick] = useState(0);
  const [failed, setFailed] = useState(false);
  const [developers, setDevelopers] = useState<Developer[]>([]);
  const { kind, city, area, developerId } = filters;

  // Without the list the screen still works: only the developer filter is missing.
  useEffect(() => {
    api
      .listDevelopers()
      .then(setDevelopers)
      .catch(() => undefined);
  }, []);

  // Re-run when coming back to the tab, so a building the user just added shows up.
  useFocusEffect(useCallback(() => setTick((t) => t + 1), []));

  useEffect(() => {
    let alive = true;
    api
      .searchBuildings(query, { kind, city, area, developerId })
      .then((found) => {
        if (!alive) return;
        setResults(found);
        setFailed(false);
      })
      .catch(() => {
        if (!alive) return;
        setResults([]);
        setFailed(true);
      });
    return () => {
      alive = false;
    };
  }, [query, kind, city, area, developerId, tick]);

  const clear = () => {
    setQuery('');
    setFilters({});
  };

  // Buildings that already have a group come first, under their own heading.
  const rows = useMemo<Row[]>(() => {
    if (!results) return [];
    const lit = results.filter((b) => b.members > 0);
    const dark = results.filter((b) => b.members === 0);
    const section = (key: string, text: string, list: Building[]): Row[] =>
      list.length
        ? [
            { type: 'heading', key, text: `${text} · ${toArabicDigits(list.length)}` },
            ...list.map((building): Row => ({ type: 'building', key: building.id, building })),
          ]
        : [];
    return [...section('lit', 'ليها مجموعة', lit), ...section('dark', 'لسه من غير مجموعة', dark)];
  }, [results]);

  const developer = developers.find((d) => d.id === developerId);
  const active = [
    kind ? { label: KIND_LABEL[kind], remove: () => setFilters({ ...filters, kind: undefined }) } : null,
    city ? { label: city, remove: () => setFilters({ ...filters, city: undefined, area: undefined }) } : null,
    area ? { label: area, remove: () => setFilters({ ...filters, area: undefined }) } : null,
    developer
      ? { label: `المطوّر: ${developer.name}`, remove: () => setFilters({ ...filters, developerId: undefined }) }
      : null,
  ].filter((f) => f !== null);

  // Typing a developer's name offers a one-tap way to see everything they built.
  const suggested = developer || query.trim().length < 2 ? [] : developers.filter((d) => matchesDeveloper(d, query)).slice(0, 2);

  return (
    <SafeAreaView edges={['top']} style={styles.safe}>
      <FlatList
        data={rows}
        keyExtractor={(row) => row.key}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.list}
        ListHeaderComponent={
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
              <View style={styles.inputBox}>
                <Icon name="search" size={22} color={colors.muted} />
                <TextInput
                  accessibilityLabel="اسم المشروع، المطوّر، المنطقة أو رقم العمارة"
                  value={query}
                  onChangeText={setQuery}
                  placeholder="مثال: بيت الوطن، بالم هيلز"
                  placeholderTextColor={colors.muted}
                  returnKeyType="search"
                  style={styles.input}
                />
                {query ? (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="امسح البحث"
                    onPress={() => setQuery('')}
                    style={styles.clear}
                  >
                    <Icon name="close" size={18} color={colors.muted} />
                  </Pressable>
                ) : null}
              </View>
              <Pressable
                accessibilityRole="button"
                onPress={() => setSheetOpen(true)}
                style={[styles.filterButton, active.length ? styles.filterOn : null]}
              >
                <Icon name="filter" size={20} color={active.length ? colors.onPrimary : colors.primary} />
                <T weight="semi" size={15} color={active.length ? colors.onPrimary : colors.primary}>
                  {active.length ? `فلتر · ${toArabicDigits(active.length)}` : 'فلتر'}
                </T>
              </Pressable>
            </View>
            {active.length ? (
              <View style={styles.chips}>
                {active.map((f) => (
                  <Pressable
                    key={f.label}
                    accessibilityRole="button"
                    accessibilityLabel={`شيل فلتر ${f.label}`}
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
            {suggested.map((d) => (
              <Pressable
                key={d.id}
                accessibilityRole="button"
                onPress={() => {
                  setQuery('');
                  setFilters({ ...filters, developerId: d.id });
                }}
                style={styles.suggest}
              >
                <Icon name="building" size={20} color={colors.primary} />
                <T weight="semi" size={14} color={colors.primary} style={{ flex: 1 }}>
                  {`كل عمارات المطوّر ${d.name}`}
                </T>
                <T size={12} color={colors.muted}>
                  {d.nameEn}
                </T>
              </Pressable>
            ))}
            {results && !failed ? (
              <T weight="semi" size={13} color={colors.muted}>
                {`${toArabicDigits(results.length)} نتيجة`}
              </T>
            ) : null}
          </View>
        }
        renderItem={({ item }) =>
          item.type === 'heading' ? (
            <T weight="semi" size={14} style={{ marginTop: 6 }}>
              {item.text}
            </T>
          ) : (
            <BuildingCard
              building={item.building}
              onPress={() => router.push({ pathname: '/building/[id]', params: { id: item.building.id } })}
            />
          )
        }
        ListEmptyComponent={
          results ? (
            <View style={styles.empty}>
              <T weight="semi" center>
                {failed ? 'ما قدرناش نجيب العماير' : 'مش لاقيين حاجة بالاسم ده'}
              </T>
              <T size={13} color={colors.muted} center>
                {failed
                  ? 'اتأكد من النت وجرّب تاني.'
                  : 'جرّب اسم تاني أو غيّر الفلتر. ولو عمارتك مش موجودة، ضيفها.'}
              </T>
              <Button
                label={failed ? 'جرّب تاني' : 'امسح الفلاتر'}
                variant="secondary"
                onPress={failed ? () => setTick((t) => t + 1) : clear}
              />
            </View>
          ) : undefined
        }
        ListFooterComponent={
          <Pressable accessibilityRole="button" onPress={() => router.push('/add-building')} style={styles.add}>
            <Icon name="plus" size={20} color={colors.primary} />
            <T weight="semi" size={15} color={colors.primary}>
              مش لاقي عمارتك؟ ضيف عمارة جديدة
            </T>
          </Pressable>
        }
      />
      <FilterSheet
        open={sheetOpen}
        value={filters}
        developers={developers}
        onClose={() => setSheetOpen(false)}
        onApply={(next) => {
          setFilters(next);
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
        <Pressable accessibilityLabel="اقفل الفلتر" style={StyleSheet.absoluteFill} onPress={onClose} />
        <View style={styles.sheet}>
          <View style={styles.grabber} />
          <T weight="bold" size={22}>
            عمارتك فين؟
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
                <View style={styles.grid}>
                  <OptionRow
                    label="كل المناطق"
                    selected={!draft.area}
                    onPress={() => setDraft({ ...draft, area: undefined })}
                    style={styles.half}
                  />
                  {CITY_AREAS[draft.city].map((a) => (
                    <OptionRow
                      key={a}
                      label={a}
                      selected={draft.area === a}
                      onPress={() => setDraft({ ...draft, area: a })}
                      style={styles.half}
                    />
                  ))}
                </View>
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
                <DeveloperPicker
                  developers={developers}
                  value={draft.developerId}
                  onChange={(id) => setDraft({ ...draft, developerId: id })}
                  noneLabel="كل المطوّرين"
                />
              </>
            ) : null}
          </ScrollView>
          <Button label="اعرض العمارات" onPress={() => onApply(draft)} />
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg, direction: 'rtl' },
  list: { padding: 20, paddingBottom: 28, gap: 10 },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  searchRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  inputBox: {
    flex: 1,
    minWidth: 0,
    height: 54,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingStart: 14,
    paddingEnd: 6,
    borderRadius: radius.md,
    borderWidth: 1.5,
    borderColor: colors.primary,
    backgroundColor: colors.surface,
  },
  clear: { width: 40, height: 44, alignItems: 'center', justifyContent: 'center' },
  input: {
    flex: 1,
    minWidth: 0,
    height: 50,
    color: colors.ink,
    fontFamily: fonts.regular,
    fontSize: 16,
    textAlign: 'right',
    writingDirection: 'rtl',
  },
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
  empty: {
    gap: 10,
    padding: 20,
    borderRadius: radius.lg,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: colors.dashed,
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
  suggest: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    borderRadius: radius.md,
    backgroundColor: colors.mint,
  },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  half: { flexBasis: '47%', flexGrow: 1 },
});
