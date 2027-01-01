import * as ImagePicker from 'expo-image-picker';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { buildingTitle } from '@/components/BuildingCard';
import { CreateGroupGuide } from '@/components/CreateGroupGuide';
import { Button, Field, Notice, OptionRow, Screen, T } from '@/components/ui';
import { ApiError, api } from '@/data/api';
import { parseInvite } from '@/data/invite';
import { ROLES, ROLE_HINT, UNIT_TYPES, proofLabelFor, unitFieldFor } from '@/data/types';
import type { Building, Role, UnitType } from '@/data/types';
import { clearCreateDraft, getCreateDraft, saveCreateDraft } from '@/state/createDraft';
import { colors, radius, toArabicDigits } from '@/theme';

type StepId = 'unit' | 'role' | 'proof' | 'whatsapp';

/**
 * Join an existing group, or create the first one when the building has none.
 * One question per screen: the unit, the person's role, the proof, and, only when
 * creating, an optional WhatsApp group. The building's own chat lives inside the app.
 */
export default function JoinScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [building, setBuilding] = useState<Building | null>(null);
  // Coming back from WhatsApp can rebuild this screen, so start from what was already filled in.
  const [saved] = useState(() => {
    const draft = getCreateDraft();
    return draft && draft.buildingId === id ? draft : null;
  });
  const [step, setStep] = useState(saved?.step ?? 0);
  const [unitType, setUnitType] = useState<UnitType>(saved?.unitType ?? 'شقة');
  const [unit, setUnit] = useState(saved?.unit ?? '');
  const [role, setRole] = useState<Role>(saved?.role ?? 'مالك');
  const [proofUri, setProofUri] = useState<string | null>(saved?.proofUri ?? null);
  const [inviteLink, setInviteLink] = useState(saved?.inviteLink ?? '');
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

  const isCreating = building?.members === 0;
  useEffect(() => {
    if (isCreating) saveCreateDraft({ buildingId: id, unitType, unit, role, proofUri, inviteLink, step });
  }, [isCreating, id, unitType, unit, role, proofUri, inviteLink, step]);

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
  const steps: StepId[] = creating ? ['unit', 'role', 'proof', 'whatsapp'] : ['unit', 'role', 'proof'];
  const index = Math.min(step, steps.length - 1);
  const current = steps[index];
  const last = index === steps.length - 1;

  // What is still needed before this step can be left, in the person's words.
  const missing =
    current === 'unit' && unit.trim() === ''
      ? 'اكتب رقم الوحدة'
      : current === 'proof' && proofUri === null
        ? 'ارفع صورة الإثبات'
        : current === 'whatsapp' && inviteLink.trim() !== '' && parseInvite(inviteLink) === null
          ? 'الرابط ده مش رابط دعوة واتساب. صلّحه أو امسحه.'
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
        inviteLink: creating ? (parseInvite(inviteLink) ?? undefined) : undefined,
      });
      clearCreateDraft();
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
      ? 'انشر المجموعة'
      : 'ابعت الطلب'
    : steps[index + 1] === 'role'
      ? 'التالي: صفتك'
      : steps[index + 1] === 'proof'
        ? 'التالي: الإثبات'
        : 'التالي: واتساب (اختياري)';

  const question =
    current === 'unit'
      ? 'وحدتك إيه؟'
      : current === 'role'
        ? 'إيه صفتك في الوحدة؟'
        : current === 'proof'
          ? 'ورّينا إثبات'
          : 'عندكم مجموعة واتساب؟';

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
            <T weight="semi" size={16} color={colors.primary} center>
              {proofUri ? 'الصورة اترفعت · دوس للتغيير' : proofLabelFor(role)}
            </T>
          </Pressable>
          <Notice>غطّي السعر والرقم القومي قبل الرفع. الصورة بيشوفها المشرف بس، وبتتمسح بعد المراجعة.</Notice>
        </>
      ) : null}

      {current === 'whatsapp' ? (
        <Notice>
          الخطوة دي اختيارية. مجموعة العمارة هتتعمل جوه جيرة بشات خاص بيها. لو عايز كمان مجموعة واتساب، اعملها وحط رابطها هنا، أو سيبها فاضية وانشر.
        </Notice>
      ) : null}
      {current === 'whatsapp' ? (
        <CreateGroupGuide
          groupName={`جيران ${buildingTitle(building)}`}
          inviteLink={inviteLink}
          onChangeInviteLink={setInviteLink}
        />
      ) : null}
    </Screen>
  );
}

function BackButton({ onPress }: { onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={styles.back}>
      <T weight="semi" size={15} color={colors.primary}>
        ‹ رجوع
      </T>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  back: { minHeight: 44, justifyContent: 'center' },
  progress: { flexDirection: 'row', gap: 6 },
  bar: { flex: 1, height: 6, borderRadius: 3, backgroundColor: colors.border },
  barOn: { backgroundColor: colors.primary },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  half: { flexBasis: '47%', flexGrow: 1 },
  proof: {
    minHeight: 120,
    padding: 16,
    borderRadius: radius.lg,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: colors.primary,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  proofDone: { borderStyle: 'solid', backgroundColor: colors.mint },
});
