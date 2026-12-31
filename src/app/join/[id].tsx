import * as ImagePicker from 'expo-image-picker';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { buildingTitle } from '@/components/BuildingCard';
import { BackLink, Button, Chip, Field, Notice, Screen, T } from '@/components/ui';
import { ApiError, api } from '@/data/api';
import { parseInvite } from '@/data/invite';
import { ROLES, UNIT_TYPES, proofLabelFor } from '@/data/types';
import type { Building, Role, UnitType } from '@/data/types';
import { colors, radius } from '@/theme';

/** Join an existing group, or create the first one when the building has none. */
export default function JoinScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [building, setBuilding] = useState<Building | null>(null);
  const [unitType, setUnitType] = useState<UnitType>('شقة');
  const [unit, setUnit] = useState('');
  const [role, setRole] = useState<Role>('مالك');
  const [proofUri, setProofUri] = useState<string | null>(null);
  const [inviteLink, setInviteLink] = useState('');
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

  if (!building) {
    return (
      <Screen>
        <BackLink />
        {error ? <T color={colors.danger}>{error}</T> : null}
      </Screen>
    );
  }

  const creating = building.members === 0;
  const linkOk = !creating || parseInvite(inviteLink) !== null;
  const ready = unit.trim() !== '' && proofUri !== null && linkOk;

  const missing = !linkOk
    ? 'حط لينك دعوة واتساب صحيح (chat.whatsapp.com/…)'
    : unit.trim() === ''
      ? 'اكتب رقم الوحدة'
      : proofUri === null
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
    if (!ready || busy || proofUri === null) return;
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
      router.replace({ pathname: '/status/[id]', params: { id: request.id } });
    } catch (e) {
      setError(
        e instanceof ApiError && e.code === 'duplicate'
          ? 'عندك طلب للعمارة دي بالفعل. هتلاقيه في «جروباتي».'
          : 'الطلب ما اتبعتش. اتأكد من النت وجرّب تاني.',
      );
      setBusy(false);
    }
  };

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
          <Button label={creating ? 'انشر الجروب' : 'ابعت الطلب'} onPress={submit} disabled={!ready || busy} />
        </>
      }
    >
      <BackLink />
      <View style={{ gap: 6 }}>
        <T weight="bold" size={26}>
          {creating ? 'ابدأ جروب جديد' : 'طلب انضمام'}
        </T>
        <T size={14} color={colors.muted}>
          {buildingTitle(building)}
        </T>
      </View>

      {creating ? (
        <>
          <Notice tone="amber">
            اعمل جروب على واتساب باسم العمارة، وشغّل «موافقة الأدمن على الأعضاء الجدد» من إعداداته، وبعدين الصق لينك الدعوة هنا.
          </Notice>
          <Field
            label="لينك دعوة جروب الواتساب"
            ltr
            value={inviteLink}
            onChangeText={setInviteLink}
            placeholder="chat.whatsapp.com/…"
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="url"
          />
        </>
      ) : null}

      <View style={{ gap: 6 }}>
        <T weight="semi" size={13}>
          ليك إيه في العمارة دي؟
        </T>
        <View style={styles.chips}>
          {UNIT_TYPES.map((u) => (
            <Chip key={u} label={u} selected={unitType === u} onPress={() => setUnitType(u)} />
          ))}
        </View>
      </View>

      <Field
        label={unitType === 'محل' ? 'رقم المحل' : 'رقم الوحدة والدور'}
        value={unit}
        onChangeText={setUnit}
        placeholder={unitType === 'محل' ? 'مثال: محل ٣ · الدور الأرضي' : 'مثال: شقة ٦ · الدور التالت'}
      />

      <View style={{ gap: 6 }}>
        <T weight="semi" size={13}>
          صفتك
        </T>
        <View style={styles.chips}>
          {ROLES.map((r) => (
            <Chip key={r} shape="block" label={r} selected={role === r} onPress={() => setRole(r)} />
          ))}
        </View>
      </View>

      <View style={{ gap: 6 }}>
        <T weight="semi" size={13}>
          الإثبات
        </T>
        <Pressable
          accessibilityRole="button"
          onPress={pickProof}
          style={[styles.proof, proofUri ? styles.proofDone : null]}
        >
          <T weight="semi" color={colors.primaryDark} center>
            {proofUri ? 'الصورة اترفعت · دوس للتغيير' : proofLabelFor(role)}
          </T>
        </Pressable>
      </View>

      <Notice>غطّي السعر والرقم القومي قبل الرفع. الصورة بيشوفها الأدمن بس، وبتتمسح بعد المراجعة.</Notice>
    </Screen>
  );
}

const styles = StyleSheet.create({
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  proof: {
    minHeight: 72,
    padding: 12,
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
