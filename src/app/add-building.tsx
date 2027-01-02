import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { BackLink, Button, Chip, Field, Screen, T } from '@/components/ui';
import { ProjectCard } from '@/components/ProjectCard';
import { SearchPicker } from '@/components/SearchPicker';
import { api } from '@/data/api';
import { CITIES, CITY_AREAS, KIND_LABEL } from '@/data/types';
import type { BuildingKind, BuildingStatus, City, Developer, Project } from '@/data/types';
import { colors } from '@/theme';

const KINDS = Object.keys(KIND_LABEL) as BuildingKind[];

export default function AddBuilding() {
  const params = useLocalSearchParams<{ developerId?: string }>();
  const [kind, setKind] = useState<BuildingKind>('compound');
  const [place, setPlace] = useState('');
  const [number, setNumber] = useState('');
  const [city, setCity] = useState<City>('القاهرة الجديدة');
  const [area, setArea] = useState<string>(CITY_AREAS['القاهرة الجديدة'][0]);

  // Areas belong to a city, so changing the city resets the area to that city's first one.
  const pickCity = (next: City) => {
    setCity(next);
    setArea(CITY_AREAS[next][0]);
  };
  const [status, setStatus] = useState<BuildingStatus>('delivered');
  const [developers, setDevelopers] = useState<Developer[]>([]);
  const [developerId, setDeveloperId] = useState<string | undefined>(params.developerId || undefined);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api
      .listDevelopers()
      .then(setDevelopers)
      .catch(() => undefined);
  }, []);
  const [error, setError] = useState(false);

  // Before a new place is made, show the ones we have under that name.
  const [known, setKnown] = useState<Project[]>([]);
  useEffect(() => {
    let alive = true;
    const name = place.trim();
    const timer = setTimeout(() => {
      if (name.length < 2) return setKnown([]);
      api
        .searchProjects(name, {}, 3)
        .then((page) => alive && setKnown(page.projects))
        .catch(() => undefined);
    }, 300);
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [place]);

  const ready = place.trim() !== '' && number.trim() !== '';

  const submit = async () => {
    if (!ready || busy) return;
    setBusy(true);
    setError(false);
    try {
      const building = await api.addBuilding({
        developerId,
        kind,
        place: place.trim(),
        buildingLabel: `عمارة ${number.trim()}`,
        city,
        area,
        status,
      });
      router.replace({ pathname: '/building/[id]', params: { id: building.id } });
    } catch {
      setError(true);
      setBusy(false);
    }
  };

  return (
    <Screen
      scroll
      footer={
        <>
          {error ? (
            <T size={13} color={colors.danger} center>
              العمارة ما اتضافتش. اتأكد إن الاسم والرقم حروف وأرقام بس، ومن النت، وجرّب تاني.
            </T>
          ) : null}
          <Button label="ضيف العمارة وكمّل" onPress={submit} disabled={!ready || busy} />
        </>
      }
    >
      <BackLink />
      <View style={{ gap: 6 }}>
        <T weight="bold" size={26}>
          ضيف عمارة جديدة
        </T>
        <T size={14} color={colors.muted}>
          اكتب اسم الكمبوند أو المكان ورقم عمارتك، وهتظهر لجيرانك على طول.
        </T>
      </View>

      <View style={{ gap: 6 }}>
        <T weight="semi" size={13}>
          النوع
        </T>
        <View style={styles.chips}>
          {KINDS.map((k) => (
            <Chip key={k} label={KIND_LABEL[k]} selected={kind === k} onPress={() => setKind(k)} />
          ))}
        </View>
      </View>

      <Field
        label={kind === 'compound' ? 'اسم الكمبوند أو المشروع' : 'الحي أو المجاورة أو الشارع'}
        value={place}
        onChangeText={setPlace}
        placeholder={kind === 'compound' ? 'مثال: Hyde Park Central' : 'مثال: شمال بيت الوطن C'}
      />
      {known.length ? (
        <View style={{ gap: 8 }}>
          <T weight="semi" size={14}>
            موجود عندنا قبل كده؟ اختاره بدل ما تضيفه تاني
          </T>
          {known.map((p) => (
            <ProjectCard
              key={p.id}
              project={p}
              onPress={() => router.push({ pathname: '/project/[id]', params: { id: p.id, number } })}
            />
          ))}
        </View>
      ) : null}
      {developers.length ? (
        <View style={{ gap: 6 }}>
          <T weight="semi" size={13}>
            المطوّر العقاري (اختياري)
          </T>
          <SearchPicker
            choices={developers}
            value={developerId}
            onChange={setDeveloperId}
            noneLabel="مش عارف"
            label="دوّر على مطوّر"
            placeholder="اكتب اسم المطوّر، مثال: بالم هيلز"
            onAdd={async (name) => {
                const id = await api.suggestDeveloper(name);
                setDevelopers((all) => (all.some((d) => d.id === id) ? all : [...all, { id, name, nameEn: name }]));
                setDeveloperId(id);
              }}
          />
        </View>
      ) : null}
      <Field label="رقم العمارة" value={number} onChangeText={setNumber} placeholder="مثال: ١٤٢" />

      <View style={{ gap: 6 }}>
        <T weight="semi" size={13}>
          المدينة
        </T>
        <View style={styles.chips}>
          {CITIES.map((c) => (
            <Chip key={c} label={c} selected={city === c} onPress={() => pickCity(c)} />
          ))}
        </View>
      </View>

      <View style={{ gap: 6 }}>
        <T weight="semi" size={13}>
          {`المنطقة في ${city}`}
        </T>
        <SearchPicker
          key={city}
          choices={CITY_AREAS[city].map((a) => ({ id: a, name: a }))}
          value={area}
          onChange={(a) => a && setArea(a)}
          label="دوّر على منطقة"
          placeholder="اكتب اسم المنطقة"
        />
      </View>

      <View style={{ gap: 6 }}>
        <T weight="semi" size={13}>
          الحالة
        </T>
        <View style={styles.chips}>
          <Chip shape="block" label="تحت الإنشاء" selected={status === 'under_construction'} onPress={() => setStatus('under_construction')} />
          <Chip shape="block" label="متسلّمة" selected={status === 'delivered'} onPress={() => setStatus('delivered')} />
        </View>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
});
