import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { BackLink, Button, Chip, Field, Screen, T } from '@/components/ui';
import { api } from '@/data/api';
import { AREAS, KIND_LABEL } from '@/data/types';
import type { Area, BuildingKind, BuildingStatus } from '@/data/types';
import { colors } from '@/theme';

const KINDS = Object.keys(KIND_LABEL) as BuildingKind[];

export default function AddBuilding() {
  const [kind, setKind] = useState<BuildingKind>('compound');
  const [place, setPlace] = useState('');
  const [number, setNumber] = useState('');
  const [area, setArea] = useState<Area>('القاهرة الجديدة');
  const [status, setStatus] = useState<BuildingStatus>('under_construction');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);

  const ready = place.trim() !== '' && number.trim() !== '';

  const submit = async () => {
    if (!ready || busy) return;
    setBusy(true);
    setError(false);
    try {
      const building = await api.addBuilding({
        kind,
        place: place.trim(),
        buildingLabel: `عمارة ${number.trim()}`,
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
              العمارة ما اتضافتش. جرّب تاني.
            </T>
          ) : null}
          <Button label="ضيف العمارة وكمّل" onPress={submit} disabled={!ready || busy} />
        </>
      }
    >
      <BackLink label="رجوع للسيرش" />
      <View style={{ gap: 6 }}>
        <T weight="bold" size={26}>
          ضيف عمارة جديدة
        </T>
        <T size={14} color={colors.muted}>
          مش لاقي عمارتك؟ ضيفها، وهتتراجع قبل ما تظهر للكل.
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
        label={kind === 'compound' ? 'اسم الكمبوند أو المشروع' : kind === 'beit_watan' ? 'المنطقة في بيت الوطن' : 'الحي أو الشارع'}
        value={place}
        onChangeText={setPlace}
        placeholder={kind === 'beit_watan' ? 'مثال: شمال بيت الوطن C' : kind === 'compound' ? 'مثال: Hyde Park Central' : 'مثال: النرجس ٣'}
      />
      <Field label="رقم العمارة" value={number} onChangeText={setNumber} placeholder="مثال: ١٤٢" />

      <View style={{ gap: 6 }}>
        <T weight="semi" size={13}>
          المنطقة
        </T>
        <View style={styles.chips}>
          {AREAS.map((a) => (
            <Chip key={a} label={a} selected={area === a} onPress={() => setArea(a)} />
          ))}
        </View>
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
