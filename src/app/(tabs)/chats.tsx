import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { FlatList, Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button, T } from '@/components/ui';
import { api } from '@/data/api';
import type { ChatRoom } from '@/data/types';
import { colors, radius } from '@/theme';
import { clockTime } from '@/time';

/** The person's rooms: each building they belong to, and each area's community. */
export default function Chats() {
  const [rooms, setRooms] = useState<ChatRoom[] | null>(null);
  const [failed, setFailed] = useState(false);

  const load = useCallback(() => {
    let alive = true;
    api
      .listChatRooms()
      .then((list) => {
        if (!alive) return;
        setRooms(list);
        setFailed(false);
      })
      .catch(() => {
        if (!alive) return;
        setRooms((current) => current ?? []);
        setFailed(true);
      });
    return () => {
      alive = false;
    };
  }, []);

  // Refresh every time the tab is shown, so new rooms and last messages appear.
  useFocusEffect(load);

  return (
    <SafeAreaView edges={['top']} style={styles.safe}>
      <FlatList
        data={rooms ?? []}
        keyExtractor={(room) => room.id}
        contentContainerStyle={styles.list}
        ListHeaderComponent={
          <T weight="bold" size={26} style={{ marginBottom: 6 }}>
            الشات
          </T>
        }
        renderItem={({ item }) => (
          <Pressable
            accessibilityRole="button"
            onPress={() => router.push({ pathname: '/chat/[id]', params: { id: item.id } })}
            style={({ pressed }) => [styles.room, pressed && { opacity: 0.85 }]}
          >
            <View style={[styles.avatar, item.kind === 'area' && styles.avatarArea]}>
              <T weight="semi" size={13} color={item.kind === 'area' ? colors.amberFg : colors.onPrimary} center>
                {item.kind === 'area' ? 'منطقة' : 'عمارة'}
              </T>
            </View>
            <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
              <View style={styles.row}>
                <T weight="semi" size={16} numberOfLines={1} style={{ flexShrink: 1 }}>
                  {item.title}
                </T>
                {item.lastAt ? (
                  <T size={12} color={colors.muted}>
                    {clockTime(item.lastAt)}
                  </T>
                ) : null}
              </View>
              <T size={14} color={colors.muted} numberOfLines={1}>
                {item.lastText ?? (item.kind === 'area' ? `كل جيرانك في ${item.subtitle}` : 'ابدأ الكلام مع جيرانك')}
              </T>
            </View>
          </Pressable>
        )}
        ListEmptyComponent={
          rooms ? (
            <View style={styles.empty}>
              <T weight="semi" center>
                {failed ? 'ما قدرناش نجيب الشات' : 'لسه مش في أي مجموعة'}
              </T>
              <T size={14} color={colors.muted} center>
                {failed
                  ? 'اتأكد من النت وجرّب تاني.'
                  : 'دوّر على عمارتك واطلب الانضمام. أول ما المشرف يوافق، شات العمارة وكوميونتي المنطقة هيظهروا هنا.'}
              </T>
              <Button
                label={failed ? 'جرّب تاني' : 'دوّر على عمارتك'}
                variant="secondary"
                onPress={failed ? load : () => router.navigate('/search')}
              />
            </View>
          ) : undefined
        }
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg, direction: 'rtl' },
  list: { padding: 20, gap: 10 },
  room: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  avatar: {
    width: 52,
    height: 52,
    borderRadius: 18,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarArea: { backgroundColor: colors.amberBg },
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
