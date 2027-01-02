import * as Linking from 'expo-linking';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';

import { buildingTitle } from '@/components/BuildingCard';
import { Button, Card, Loading, Screen, T } from '@/components/ui';
import { api } from '@/data/api';
import type { Building, JoinRequest } from '@/data/types';
import { colors } from '@/theme';

const POLL_MS = 1500;

function Badge({ status }: { status: JoinRequest['status'] }) {
  const palette = {
    pending: { bg: colors.amberBg, fg: colors.amberFg },
    approved: { bg: colors.primary, fg: colors.onPrimary },
    rejected: { bg: colors.dangerBg, fg: colors.danger },
  }[status];
  return (
    <View style={[styles.badge, { backgroundColor: palette.bg }]}>
      <Svg
        width={38}
        height={38}
        viewBox="0 0 24 24"
        fill="none"
        stroke={palette.fg}
        strokeWidth={2.2}
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {status === 'pending' ? (
          <>
            <Circle cx={12} cy={12} r={9} />
            <Path d="M12 7v5l3 2" />
          </>
        ) : status === 'approved' ? (
          <Path d="M5 12.5l4.5 4.5L19 7.5" />
        ) : (
          <Path d="M6 6l12 12M18 6L6 18" />
        )}
      </Svg>
    </View>
  );
}

function Step({ label, state }: { label: string; state: 'done' | 'now' | 'todo' }) {
  return (
    <View style={styles.step}>
      <View
        style={[
          styles.stepDot,
          state === 'done' && { backgroundColor: colors.primary, borderColor: colors.primary },
          state === 'now' && { backgroundColor: colors.amberBg, borderColor: colors.amberFg },
        ]}
      />
      <T weight={state === 'todo' ? 'regular' : 'semi'} color={state === 'todo' ? colors.muted : colors.ink}>
        {label}
      </T>
    </View>
  );
}

export default function StatusScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [request, setRequest] = useState<JoinRequest | null | undefined>(undefined);
  const [building, setBuilding] = useState<Building | null>(null);
  const [linkError, setLinkError] = useState(false);
  const [hasWhatsApp, setHasWhatsApp] = useState(false);
  const [chatError, setChatError] = useState(false);

  const approved = request?.status === 'approved';
  useEffect(() => {
    if (!approved) return;
    let alive = true;
    api
      .getInviteLink(id)
      .then((link) => alive && setHasWhatsApp(Boolean(link)))
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [approved, id]);

  useEffect(() => {
    let alive = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const load = async () => {
      const next = await api.getRequest(id).catch(() => undefined);
      if (!alive) return;
      // A failed check (no network) is not an answer: keep what we have and try again.
      if (next === undefined) {
        timer = setTimeout(load, POLL_MS * 2);
        return;
      }
      setRequest(next);
      if (next) {
        api
          .getBuilding(next.buildingId)
          .then((b) => alive && setBuilding(b))
          .catch(() => undefined);
      }
      // Keep checking only while the admin has not answered yet.
      if (next?.status === 'pending') timer = setTimeout(load, POLL_MS);
    };
    load();
    return () => {
      alive = false;
      if (timer) clearTimeout(timer);
    };
  }, [id]);

  if (request === undefined)
    return (
      <Screen>
        <Loading />
      </Screen>
    );
  if (request === null) {
    return (
      <Screen>
        <T weight="bold" size={22}>
          الطلب ده مش موجود
        </T>
        <Button label="الرئيسية" onPress={() => router.replace('/search')} />
      </Screen>
    );
  }

  const creating = request.mode === 'create';
  const title =
    request.status === 'pending'
      ? creating
        ? 'بنعمل المجموعة'
        : 'طلبك عند المشرف'
      : request.status === 'approved'
        ? creating
          ? 'المجموعة اتعملت وانت المشرف'
          : 'اتقبلت في المجموعة'
        : 'الطلب ما اتقبلش';

  const openGroup = async () => {
    setLinkError(false);
    const link = await api.getInviteLink(request.id).catch(() => null);
    if (!link) return setLinkError(true);
    const url = link.startsWith('http') ? link : `https://${link}`;
    Linking.openURL(url).catch(() => setLinkError(true));
  };

  const openChat = async () => {
    setChatError(false);
    const rooms = await api.listChatRooms().catch(() => []);
    const room = rooms.find((r) => r.buildingId === request.buildingId);
    if (!room) return setChatError(true);
    router.push({ pathname: '/chat/[id]', params: { id: room.id } });
  };

  return (
    <Screen
      style={{ paddingTop: 40, gap: 18 }}
      footer={
        <>
          {request.status === 'approved' ? <Button label="افتح شات العمارة" onPress={openChat} /> : null}
          {request.status === 'approved' && hasWhatsApp ? (
            <Button label="افتح مجموعة الواتساب" variant="secondary" onPress={openGroup} />
          ) : null}
          {request.status === 'rejected' && building ? (
            <Button
              label="ارفع إثبات تاني"
              onPress={() => router.replace({ pathname: '/join/[id]', params: { id: building.id } })}
            />
          ) : null}
          <Button label="الرئيسية" variant="secondary" onPress={() => router.replace('/search')} />
        </>
      }
    >
      <View style={{ alignItems: 'center', gap: 12 }}>
        <Badge status={request.status} />
        <T weight="bold" size={26} center>
          {title}
        </T>
        {building ? (
          <T color={colors.muted} center>
            {buildingTitle(building)}
          </T>
        ) : null}
      </View>

      {request.status === 'rejected' ? (
        <Card>
          <T weight="semi" size={13} color={colors.muted}>
            سبب المشرف
          </T>
          <T weight="semi" size={16}>
            {request.rejectReason ?? 'الإثبات مش واضح. ابعت صورة أوضح.'}
          </T>
        </Card>
      ) : (
        <Card style={{ gap: 14, padding: 18 }}>
          <Step label="الطلب اتبعت" state="done" />
          <Step
            label={creating ? 'المجموعة بتتعمل' : 'المشرف بيراجع الإثبات'}
            state={request.status === 'pending' ? 'now' : 'done'}
          />
          <Step label="ادخل شات العمارة" state={request.status === 'approved' ? 'now' : 'todo'} />
        </Card>
      )}

      {request.status === 'pending' ? (
        <T size={14} color={colors.muted} center>
          الرد بيظهر هنا أول ما ييجي. تقدر تقفل الشاشة دي وترجع لها من «مجموعاتي».
        </T>
      ) : null}
      {chatError ? (
        <T size={13} color={colors.danger} center>
          ما قدرناش نفتح الشات. اتأكد من النت وجرّب تاني.
        </T>
      ) : null}
      {linkError ? (
        <T size={13} color={colors.danger} center>
          ما قدرناش نفتح واتساب. اتأكد إنه متسطب وجرّب تاني.
        </T>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  badge: { width: 76, height: 76, borderRadius: 38, alignItems: 'center', justifyContent: 'center' },
  step: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  stepDot: { width: 24, height: 24, borderRadius: 12, borderWidth: 2, borderColor: colors.dashed },
});
