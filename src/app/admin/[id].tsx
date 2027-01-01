import { useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { View } from 'react-native';

import { buildingTitle } from '@/components/BuildingCard';
import { CreateGroupGuide } from '@/components/CreateGroupGuide';
import { ReviewList } from '@/components/ReviewList';
import { Button, Card, T } from '@/components/ui';
import { api } from '@/data/api';
import { parseInvite } from '@/data/invite';
import type { Building } from '@/data/types';
import { setLinkTarget } from '@/state/createDraft';
import { colors } from '@/theme';

/** Group admin: pending join requests for one building, and the optional WhatsApp link. */
export default function AdminScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [building, setBuilding] = useState<Building | null>(null);

  useEffect(() => {
    let alive = true;
    api.getBuilding(id).then((b) => alive && setBuilding(b));
    return () => {
      alive = false;
    };
  }, [id]);

  const load = useCallback(() => api.listPendingJoins(id), [id]);

  return (
    <ReviewList
      title="لوحة المشرف"
      subtitle={building ? buildingTitle(building) : undefined}
      emptyText={
        api.mode === 'mock'
          ? 'وضع التجربة: مفيش مستخدمين تانيين، فمفيش طلبات تراجعها.'
          : 'مفيش طلبات مستنية دلوقتي.'
      }
      load={load}
    >
      {building ? <WhatsAppLink buildingId={id} groupName={`جيران ${buildingTitle(building)}`} /> : null}
    </ReviewList>
  );
}

/**
 * The building's chat lives in the app. An admin who also wants a WhatsApp group can
 * attach its invite link here, change it, or remove it.
 */
function WhatsAppLink({ buildingId, groupName }: { buildingId: string; groupName: string }) {
  const [saved, setSaved] = useState<string | null | undefined>(undefined);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);

  useEffect(() => {
    let alive = true;
    api
      .getGroupInviteLink(buildingId)
      .then((link) => alive && setSaved(link))
      .catch(() => alive && setSaved(null));
    return () => {
      alive = false;
    };
  }, [buildingId]);

  // While the form is open, a link shared from WhatsApp should come back to this screen.
  useEffect(() => {
    if (!editing) return;
    setLinkTarget(buildingId);
    return () => setLinkTarget(null);
  }, [editing, buildingId]);

  if (saved === undefined) return null;

  const store = async (link: string | null) => {
    if (busy) return;
    setBusy(true);
    setError(false);
    try {
      await api.setGroupInviteLink(buildingId, link);
      setSaved(link);
      setEditing(false);
      setDraft('');
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  };

  if (!editing) {
    return (
      <Card style={{ gap: 10 }}>
        <T weight="semi" size={16}>
          {saved ? 'مجموعة واتساب مربوطة' : 'مجموعة واتساب (اختياري)'}
        </T>
        <T size={14} color={colors.muted}>
          {saved
            ? 'الأعضاء المتقبلين بيشوفوا زرار «افتح مجموعة الواتساب» جنب شات العمارة.'
            : 'شات العمارة شغال جوه جيرة. لو عندكم مجموعة واتساب كمان، اربطها هنا.'}
        </T>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Button
            label={saved ? 'غيّر الرابط' : 'اربط مجموعة واتساب'}
            variant="secondary"
            onPress={() => setEditing(true)}
            style={{ flex: 1 }}
          />
          {saved ? (
            <Button label="شيل الرابط" variant="danger" onPress={() => store(null)} disabled={busy} style={{ flex: 1 }} />
          ) : null}
        </View>
        {error ? (
          <T size={13} color={colors.danger}>
            التغيير ما اتحفظش. اتأكد من النت وجرّب تاني.
          </T>
        ) : null}
      </Card>
    );
  }

  const link = parseInvite(draft);
  return (
    <View style={{ gap: 12 }}>
      <CreateGroupGuide groupName={groupName} inviteLink={draft} onChangeInviteLink={setDraft} />
      {error ? (
        <T size={13} color={colors.danger}>
          الرابط ما اتحفظش. اتأكد من النت وجرّب تاني.
        </T>
      ) : null}
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Button label="احفظ الرابط" onPress={() => store(link)} disabled={!link || busy} style={{ flex: 1 }} />
        <Button label="الغي" variant="secondary" onPress={() => setEditing(false)} style={{ flex: 1 }} />
      </View>
    </View>
  );
}
