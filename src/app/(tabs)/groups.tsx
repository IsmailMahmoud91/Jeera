import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { FlatList, Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { buildingTitle } from '@/components/BuildingCard';
import { Facade, litWindows } from '@/components/Logo';
import { Button, Loading, T, Tag } from '@/components/ui';
import { api } from '@/data/api';
import type { Building, JoinRequest } from '@/data/types';
import { useSession } from '@/state/session';
import { colors, radius } from '@/theme';

interface Row {
  request: JoinRequest;
  building: Building | null;
}

function tagFor(r: JoinRequest) {
  if (r.status === 'pending') return { label: 'مستني', tone: 'amber' } as const;
  if (r.status === 'rejected') return { label: 'اترفض', tone: 'danger' } as const;
  return r.mode === 'create' ? ({ label: 'مشرف', tone: 'ink' } as const) : ({ label: 'عضو', tone: 'mint' } as const);
}

export default function Groups() {
  const session = useSession();
  const [rows, setRows] = useState<Row[] | null>(null);
  const [staff, setStaff] = useState(false);
  const [failed, setFailed] = useState(false);

  const load = useCallback(() => {
    let alive = true;
    (async () => {
      const requests = await api.listMyRequests().catch(() => null);
      // No network is not the same as no groups.
      if (!requests) {
        if (alive) setFailed(true);
        return;
      }
      if (alive) setFailed(false);
      const withBuildings = await Promise.all(
        requests.map(async (request) => ({
          request,
          building: await api.getBuilding(request.buildingId).catch(() => null),
        })),
      );
      if (alive) setRows(withBuildings);
      const isStaff = await api.isStaff().catch(() => false);
      if (alive) setStaff(isStaff);
    })();
    return () => {
      alive = false;
    };
  }, []);
  useFocusEffect(load);

  return (
    <SafeAreaView edges={['top']} style={styles.safe}>
      <FlatList
        data={rows ?? []}
        keyExtractor={(row) => row.request.id}
        contentContainerStyle={styles.list}
        ListHeaderComponent={
          <T weight="bold" size={26}>
            مجموعاتي
          </T>
        }
        renderItem={({ item }) => {
          const tag = tagFor(item.request);
          return (
            <Pressable
              accessibilityRole="button"
              onPress={() =>
                // An approved "create" request means this person runs the building's group.
                item.request.mode === 'create' && item.request.status === 'approved'
                  ? router.push({ pathname: '/admin/[id]', params: { id: item.request.buildingId } })
                  : router.push({ pathname: '/status/[id]', params: { id: item.request.id } })
              }
              style={({ pressed }) => [styles.card, pressed && { opacity: 0.85 }]}
            >
              <Facade lit={litWindows(item.building?.members ?? 0)} />
              <View style={{ flex: 1, minWidth: 0, gap: 8 }}>
                <View style={styles.row}>
                  <T weight="bold" size={16} style={{ flexShrink: 1 }}>
                    {item.building ? buildingTitle(item.building) : 'عمارة اتشالت'}
                  </T>
                  <Tag label={tag.label} tone={tag.tone} />
                </View>
                <T size={13} color={colors.muted}>
                  {`${item.request.unitType} · ${item.request.unit} · ${item.request.role}`}
                </T>
              </View>
            </Pressable>
          );
        }}
        ListEmptyComponent={
          failed ? (
            <View style={styles.empty}>
              <T weight="semi" center>
                ما قدرناش نجيب مجموعاتك
              </T>
              <T size={13} color={colors.muted} center>
                اتأكد من النت وجرّب تاني.
              </T>
              <Button label="جرّب تاني" onPress={load} />
            </View>
          ) : rows ? (
            <View style={styles.empty}>
              <T weight="semi" center>
                لسه ما دخلتش أي مجموعة
              </T>
              <T size={13} color={colors.muted} center>
                دوّر على عمارتك واطلب الانضمام، وهتلاقي طلباتك ومجموعاتك هنا.
              </T>
              <Button label="دوّر على عمارتك" onPress={() => router.push('/search')} />
            </View>
          ) : (
            <Loading />
          )
        }
        ListFooterComponent={
          <View style={{ gap: 10, marginTop: 12 }}>
            {staff ? <Button label="مراجعة المجموعات الجديدة" onPress={() => router.push('/staff-review')} /> : null}
            <Button
              label="تسجيل الخروج"
              variant="secondary"
              onPress={async () => {
                await session.signOut();
                router.replace('/login');
              }}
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
  card: {
    padding: 14,
    paddingHorizontal: 16,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  empty: {
    gap: 10,
    padding: 20,
    borderRadius: radius.lg,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: colors.dashed,
  },
});
