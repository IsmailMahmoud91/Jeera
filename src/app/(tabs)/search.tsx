import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BuildingCard } from '@/components/BuildingCard';
import { Logo } from '@/components/Logo';
import { UpdateBanner } from '@/components/UpdateBanner';
import { usePendingInvite } from '@/state/createDraft';
import { Button, Chip, Field, Notice, T } from '@/components/ui';
import { api } from '@/data/api';
import { CITIES, CITY_AREAS, KIND_LABEL } from '@/data/types';
import type { Building, BuildingKind, City } from '@/data/types';
import { colors, radius, toArabicDigits } from '@/theme';

const KINDS = Object.keys(KIND_LABEL) as BuildingKind[];

export default function Search() {
  const pendingInvite = usePendingInvite();
  const [query, setQuery] = useState('');
  const [kind, setKind] = useState<BuildingKind | undefined>();
  const [city, setCity] = useState<City | undefined>();
  const [area, setArea] = useState<string | undefined>();
  const [results, setResults] = useState<Building[] | null>(null);
  const [tick, setTick] = useState(0);
  const [failed, setFailed] = useState(false);

  // Re-run when coming back to the tab, so a building the user just added shows up.
  useFocusEffect(useCallback(() => setTick((t) => t + 1), []));

  useEffect(() => {
    let alive = true;
    api
      .searchBuildings(query, { kind, city, area })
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
  }, [query, kind, city, area, tick]);

  // An area only exists inside its city, so picking another city clears it.
  const pickCity = (next: City | undefined) => {
    setCity(next);
    setArea(undefined);
  };

  const clear = () => {
    setQuery('');
    setKind(undefined);
    pickCity(undefined);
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
            <UpdateBanner />
            {pendingInvite ? (
              <Notice>معاك رابط مجموعة واتساب جاهز. اختار عمارتك وابدأ مجموعتها، والرابط هيتحط لوحده.</Notice>
            ) : null}
            <View style={styles.brand}>
              <Logo size={32} />
              <T weight="bold" size={22} color={colors.primary}>
                جيرة
              </T>
            </View>
            <T weight="bold" size={26}>
              مين منوّر في عمارتك؟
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
                المدينة
              </T>
              <View style={styles.chips}>
                <Chip label="كل المدن" selected={!city} onPress={() => pickCity(undefined)} />
                {CITIES.map((c) => (
                  <Chip key={c} label={c} selected={city === c} onPress={() => pickCity(c)} />
                ))}
              </View>
            </View>
            {city ? (
              <View style={{ gap: 6 }}>
                <T weight="semi" size={12} color={colors.muted}>
                  {`المنطقة في ${city}`}
                </T>
                <View style={styles.chips}>
                  <Chip label="كل المناطق" selected={!area} onPress={() => setArea(undefined)} />
                  {CITY_AREAS[city].map((a) => (
                    <Chip key={a} label={a} selected={area === a} onPress={() => setArea(a)} />
                  ))}
                </View>
              </View>
            ) : null}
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
              variant="accent"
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
    borderColor: colors.dashed,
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
    borderColor: colors.dashed,
  },
});
