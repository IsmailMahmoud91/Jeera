import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BuildingCard } from '@/components/BuildingCard';
import { Logo } from '@/components/Logo';
import { Button, Chip, Field, T } from '@/components/ui';
import { api } from '@/data/api';
import { AREAS, KIND_LABEL } from '@/data/types';
import type { Area, Building, BuildingKind } from '@/data/types';
import { colors, radius, toArabicDigits } from '@/theme';

const KINDS = Object.keys(KIND_LABEL) as BuildingKind[];

export default function Search() {
  const [query, setQuery] = useState('');
  const [kind, setKind] = useState<BuildingKind | undefined>();
  const [area, setArea] = useState<Area | undefined>();
  const [results, setResults] = useState<Building[] | null>(null);
  const [tick, setTick] = useState(0);
  const [failed, setFailed] = useState(false);

  // Re-run when coming back to the tab, so a building the user just added shows up.
  useFocusEffect(useCallback(() => setTick((t) => t + 1), []));

  useEffect(() => {
    let alive = true;
    api
      .searchBuildings(query, { kind, area })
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
  }, [query, kind, area, tick]);

  const clear = () => {
    setQuery('');
    setKind(undefined);
    setArea(undefined);
  };

  return (
    <SafeAreaView edges={['top']} style={styles.safe}>
      <FlatList
        data={results ?? []}
        keyExtractor={(b) => b.id}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.list}
        ListHeaderComponent={
          <View style={{ gap: 12 }}>
            <View style={styles.brand}>
              <Logo size={28} />
              <T weight="bold" size={16} color={colors.primary}>
                جيرة
              </T>
            </View>
            <T weight="bold" size={26}>
              دوّر على عمارتك
            </T>
            <Field
              label="اسم المشروع، المنطقة أو رقم العمارة"
              value={query}
              onChangeText={setQuery}
              placeholder="مثال: بيت الوطن، Hyde Park، النرجس"
              returnKeyType="search"
              style={{ borderColor: colors.primary, borderWidth: 1.5 }}
            />
            <View style={{ gap: 6 }}>
              <T weight="semi" size={12} color={colors.muted}>
                النوع
              </T>
              <View style={styles.chips}>
                <Chip label="الكل" selected={!kind} onPress={() => setKind(undefined)} />
                {KINDS.map((k) => (
                  <Chip key={k} label={KIND_LABEL[k]} selected={kind === k} onPress={() => setKind(k)} />
                ))}
              </View>
            </View>
            <View style={{ gap: 6 }}>
              <T weight="semi" size={12} color={colors.muted}>
                المنطقة
              </T>
              <View style={styles.chips}>
                <Chip label="الكل" selected={!area} onPress={() => setArea(undefined)} />
                {AREAS.map((a) => (
                  <Chip key={a} label={a} selected={area === a} onPress={() => setArea(a)} />
                ))}
              </View>
            </View>
            {results && !failed ? (
              <T weight="semi" size={13} color={colors.muted}>
                {`${toArabicDigits(results.length)} نتيجة`}
              </T>
            ) : null}
          </View>
        }
        renderItem={({ item }) => (
          <BuildingCard
            building={item}
            onPress={() => router.push({ pathname: '/building/[id]', params: { id: item.id } })}
          />
        )}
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
          <View style={styles.add}>
            <T size={14} color={colors.muted} style={{ flexShrink: 1 }}>
              مش لاقي عمارتك؟
            </T>
            <Button
              label="ضيف عمارة جديدة"
              variant="secondary"
              onPress={() => router.push('/add-building')}
              style={{ minHeight: 44 }}
            />
          </View>
        }
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg, direction: 'rtl' },
  list: { padding: 20, paddingBottom: 28, gap: 10 },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  empty: {
    gap: 10,
    padding: 20,
    borderRadius: radius.lg,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: '#9FB0A7',
  },
  add: {
    marginTop: 6,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    padding: 12,
    paddingHorizontal: 16,
    borderRadius: radius.lg,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: '#9FB0A7',
  },
});
