import * as ImagePicker from 'expo-image-picker';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { buildingTitle } from '@/components/BuildingCard';
import { Icon } from '@/components/Icon';
import { Button, Field, Notice, OptionRow, Screen, T } from '@/components/ui';
import { ApiError, api } from '@/data/api';
import { ROLES, ROLE_HINT, UNIT_TYPES, proofLabelFor, unitFieldFor } from '@/data/types';
import type { Building, Role, UnitType } from '@/data/types';
import { colors, radius, toArabicDigits } from '@/theme';

type StepId = 'unit' | 'role' | 'proof';

/**
 * Join an existing group, or create the first one when the building has none.
 * One question per screen: the unit, the person's role, and the proof. A new group is
 * created straight away with its own chat; a WhatsApp link can be added later by the admin.
 */
export default function JoinScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [building, setBuilding] = useState<Building | null>(null);
  const [step, setStep] = useState(0);
  const [unitType, setUnitType] = useState<UnitType>('شقة');
  const [unit, setUnit] = useState('');
  const [role, setRole] = useState<Role>('مالك');
  const [proofUri, setProofUri] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    api
      .getBuilding(id)
      .then((b) => alive && setBuilding(b))
      .catch(() => alive && setError('ما قدرناش نجيب بيانات العمارة. اتأكد من النت.'));
    return () => {
      alive = false;
    };
  }, [id]);

  const leave = () => (router.canGoBack() ? router.back() : router.replace('/search'));

  if (!building) {
    return (
      <Screen>
        <BackButton onPress={leave} />
        {error ? <T color={colors.danger}>{error}</T> : null}
      </Screen>
    );
  }

  const creating = building.members === 0;
  const steps: StepId[] = ['unit', 'role', 'proof'];
  const index = Math.min(step, steps.length - 1);
  const current = steps[index];
  const last = index === steps.length - 1;

  // What is still needed before this step can be left, in the person's words.
  const missing =
    current === 'unit' && unit.trim() === ''
      ? 'اكتب رقم الوحدة'
      : current === 'proof' && proofUri === null
        ? 'ارفع صورة الإثبات'
        : null;

  const pickProof = async () => {
    setError(null);
    try {
      const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.6 });
      if (!result.canceled && result.assets[0]) setProofUri(result.assets[0].uri);
    } catch {
      setError('ما قدرناش نفتح الصور. جرّب تاني.');
    }
  };

  const submit = async () => {
    if (busy || proofUri === null) return;
    setBusy(true);
    setError(null);
    try {
      const request = await api.submitRequest({
        buildingId: building.id,
        mode: creating ? 'create' : 'join',
        unitType,
        unit: unit.trim(),
        role,
        proofUri,
      });
      router.replace({ pathname: '/status/[id]', params: { id: request.id } });
    } catch (e) {
      setError(
        e instanceof ApiError && e.code === 'duplicate'
          ? 'عندك طلب للعمارة دي بالفعل. هتلاقيه في «مجموعاتي».'
          : 'الطلب ما اتبعتش. اتأكد من النت وجرّب تاني.',
      );
      setBusy(false);
    }
  };

  const next = () => {
    setError(null);
    if (last) submit();
    else setStep(index + 1);
  };

  const nextLabel = last
    ? creating
      ? 'ابدأ المجموعة'
      : 'ابعت الطلب'
    : steps[index + 1] === 'role'
      ? 'التالي: صفتك'
      : 'التالي: الإثبات';

  const question =
    current === 'unit'
      ? 'وحدتك إيه؟'
      : current === 'role'
        ? 'إيه صفتك في الوحدة؟'
        : 'ورّينا إثبات';

  return (
    <Screen
      scroll
      footer={
        <>
          {missing ? (
            <T size={13} color={colors.amberFg} center>
              {missing}
            </T>
          ) : null}
          {error ? (
            <T size={13} color={colors.danger} center>
              {error}
            </T>
          ) : null}
          <Button label={nextLabel} onPress={next} disabled={missing !== null || busy} />
        </>
      }
    >
      <View style={styles.top}>
        <BackButton onPress={index === 0 ? leave : () => setStep(index - 1)} />
        <T weight="semi" size={14} color={colors.muted}>
          {`خطوة ${toArabicDigits(index + 1)} من ${toArabicDigits(steps.length)}`}
        </T>
      </View>
      <View
        accessibilityRole="progressbar"
        accessibilityValue={{ min: 1, max: steps.length, now: index + 1 }}
        style={styles.progress}
      >
        {steps.map((s, i) => (
          <View key={s} style={[styles.bar, i <= index && styles.barOn]} />
        ))}
      </View>

      <View style={{ gap: 4 }}>
        <T size={14} color={colors.muted}>
          {`${creating ? 'ابدأ مجموعة جديدة' : 'طلب انضمام'} · ${buildingTitle(building)}`}
        </T>
        <T weight="bold" size={26}>
          {question}
        </T>
      </View>

      {current === 'unit' ? (
        <>
          <View style={styles.grid}>
            {UNIT_TYPES.map((u) => (
              <OptionRow
                key={u}
                label={u}
                selected={unitType === u}
                onPress={() => setUnitType(u)}
                style={styles.half}
              />
            ))}
          </View>
          <Field
            label={unitFieldFor(unitType).label}
            value={unit}
            onChangeText={setUnit}
            placeholder={unitFieldFor(unitType).placeholder}
          />
        </>
      ) : null}

      {current === 'role' ? (
        <View style={{ gap: 10 }}>
          {ROLES.map((r) => (
            <OptionRow key={r} label={r} hint={ROLE_HINT[r]} selected={role === r} onPress={() => setRole(r)} />
          ))}
        </View>
      ) : null}

      {current === 'proof' ? (
        <>
          <Pressable
            accessibilityRole="button"
            onPress={pickProof}
            style={[styles.proof, proofUri ? styles.proofDone : null]}
          >
            <View style={styles.proofIcon}>
              <Icon name={proofUri ? 'check' : 'upload'} size={26} color={colors.primary} />
            </View>
            <T weight="semi" size={16} color={colors.primary} center>
              {proofUri ? 'الصورة اترفعت · دوس للتغيير' : proofLabelFor(role)}
            </T>
          </Pressable>
          <Notice>
            {creating
              ? 'غطّي السعر والرقم القومي قبل الرفع. المجموعة بتتعمل على طول، والصورة بيشوفها فريق جيرة بس لو احتاج يتأكد.'
              : 'غطّي السعر والرقم القومي قبل الرفع. الصورة بيشوفها المشرف بس، وبتتمسح بعد المراجعة.'}
          </Notice>
        </>
      ) : null}

    </Screen>
  );
}

function BackButton({ onPress }: { onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={styles.back}>
      <Icon name="back" size={20} color={colors.primary} />
      <T weight="semi" size={15} color={colors.primary}>
        رجوع
      </T>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  back: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 4 },
  progress: { flexDirection: 'row', gap: 6 },
  bar: { flex: 1, height: 6, borderRadius: 3, backgroundColor: colors.border },
  barOn: { backgroundColor: colors.primary },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  half: { flexBasis: '47%', flexGrow: 1 },
  proof: {
    minHeight: 140,
    padding: 16,
    gap: 10,
    borderRadius: radius.lg,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: colors.primary,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  proofDone: { borderStyle: 'solid', backgroundColor: colors.mint },
  proofIcon: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: colors.mint,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
