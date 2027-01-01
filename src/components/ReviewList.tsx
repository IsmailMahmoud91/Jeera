import * as Linking from 'expo-linking';
import { useCallback, useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { buildingTitle } from '@/components/BuildingCard';
import { BackLink, Button, Card, Notice, Screen, T, Tag } from '@/components/ui';
import { api } from '@/data/api';
import type { Building, JoinRequest } from '@/data/types';
import { colors } from '@/theme';

interface Row {
  request: JoinRequest;
  building: Building | null;
}

/**
 * Pending requests with approve / reject. Used by a group admin for one building's
 * join requests, and by Jeera staff for new-group requests.
 */
export function ReviewList({
  title,
  subtitle,
  emptyText,
  load,
  children,
}: {
  title: string;
  subtitle?: string;
  emptyText: string;
  /** Shown between the heading and the requests. */
  children?: ReactNode;
  load: () => Promise<JoinRequest[]>;
}) {
  const [rows, setRows] = useState<Row[] | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    try {
      const requests = await load();
      setRows(
        await Promise.all(
          requests.map(async (request) => ({ request, building: await api.getBuilding(request.buildingId) })),
        ),
      );
    } catch {
      setRows([]);
      setError('ما قدرناش نجيب الطلبات. اتأكد من النت وجرّب تاني.');
    }
  }, [load]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const decide = async (request: JoinRequest, approve: boolean) => {
    if (busyId) return;
    setBusyId(request.id);
    setError(null);
    try {
      await api.decideRequest(request.id, approve);
      setRows((current) => current?.filter((row) => row.request.id !== request.id) ?? null);
    } catch {
      setError('القرار ما اتسجلش. ممكن يكون الطلب اتراجع خلاص. حدّث الصفحة.');
      refresh();
    } finally {
      setBusyId(null);
    }
  };

  const viewProof = async (request: JoinRequest) => {
    const url = await api.getProofUrl(request);
    if (!url) return setError('ما قدرناش نفتح صورة الإثبات.');
    Linking.openURL(url).catch(() => setError('ما قدرناش نفتح صورة الإثبات.'));
  };

  return (
    <Screen scroll>
      <BackLink />
      <View style={{ gap: 6 }}>
        <T weight="bold" size={26}>
          {title}
        </T>
        {subtitle ? (
          <T size={14} color={colors.muted}>
            {subtitle}
          </T>
        ) : null}
      </View>
      {children}

      {error ? (
        <T size={13} color={colors.danger}>
          {error}
        </T>
      ) : null}

      {rows === null ? null : rows.length === 0 ? (
        <Notice>{emptyText}</Notice>
      ) : (
        rows.map(({ request, building }) => (
          <Card key={request.id} style={{ gap: 10 }}>
            <View style={styles.row}>
              <T weight="bold" size={16} style={{ flexShrink: 1 }}>
                {`${request.unitType} · ${request.unit}`}
              </T>
              <Tag label={request.role} tone="amber" />
            </View>
            {building ? (
              <T size={13} color={colors.muted}>
                {buildingTitle(building)}
              </T>
            ) : null}
            {request.mode === 'create' && request.inviteLink ? (
              <T size={13} color={colors.muted} style={{ writingDirection: 'ltr', textAlign: 'left' }}>
                {request.inviteLink}
              </T>
            ) : null}
            <Button label="شوف الإثبات" variant="secondary" onPress={() => viewProof(request)} style={styles.small} />
            <View style={styles.actions}>
              <Button
                label="قبول"
                onPress={() => decide(request, true)}
                disabled={busyId !== null}
                style={styles.action}
              />
              <Button
                label="رفض"
                variant="danger"
                onPress={() => decide(request, false)}
                disabled={busyId !== null}
                style={styles.action}
              />
            </View>
          </Card>
        ))
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  actions: { flexDirection: 'row', gap: 8 },
  action: { flex: 1, minHeight: 48 },
  small: { minHeight: 44 },
});
