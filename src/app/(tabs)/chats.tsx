import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { FlatList, Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { RoomAvatar } from '@/components/Avatar';
import { Icon } from '@/components/Icon';
import { PushCard } from '@/components/PushCard';
import { Button, Loading, T } from '@/components/ui';
import { api } from '@/data/api';
import type { ChatRoom } from '@/data/types';
import { setUnreadFrom } from '@/state/unread';
import { colors, radius, toArabicDigits } from '@/theme';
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
        setUnreadFrom(list);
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
          <View style={{ gap: 12, marginBottom: 6 }}>
            <T weight="bold" size={26}>
              الشات
            </T>
            {rooms?.length ? <PushCard /> : null}
          </View>
        }
        renderItem={({ item }) => (
          <Pressable
            accessibilityRole="button"
            onPress={() => router.push({ pathname: '/chat/[id]', params: { id: item.id } })}
            style={({ pressed }) => [styles.room, pressed && { opacity: 0.85 }]}
          >
            <RoomAvatar kind={item.kind} size={52} />
            <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
              <View style={styles.row}>
                <T weight="semi" size={16} numberOfLines={2} style={{ flex: 1, minWidth: 0 }}>
                  {item.title}
                </T>
                {item.lastAt ? (
                  <T size={12} color={colors.muted} numberOfLines={1} style={{ flexShrink: 0 }}>
                    {clockTime(item.lastAt)}
                  </T>
                ) : null}
              </View>
              <View style={styles.row}>
                <T
                  size={14}
                  weight={item.unread ? 'semi' : 'regular'}
                  color={item.unread ? colors.ink : colors.muted}
                  numberOfLines={1}
                  style={{ flex: 1, minWidth: 0 }}
                >
                  {item.lastText ?? (item.kind === 'area' ? `كل جيرانك في ${item.subtitle}` : 'ابدأ الكلام مع جيرانك')}
                </T>
                {item.kind === 'area' ? (
                  <View style={styles.badge}>
                    <T weight="semi" size={11} color={colors.amberFg}>
                      كوميونتي
                    </T>
                  </View>
                ) : null}
                {item.muted && item.kind === 'building' ? <Icon name="bellOff" size={16} color={colors.muted} /> : null}
                {item.unread ? (
                  <View
                    accessibilityLabel={`${toArabicDigits(Math.min(item.unread, 99))} رسالة جديدة`}
                    style={[styles.unread, item.muted && { backgroundColor: colors.muted }]}
                  >
                    <T weight="semi" size={12} color={colors.onPrimary} center>
                      {item.unread > 99 ? '+٩٩' : toArabicDigits(item.unread)}
                    </T>
                  </View>
                ) : null}
              </View>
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
          ) : (
            <Loading />
          )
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
  badge: { paddingVertical: 1, paddingHorizontal: 8, borderRadius: 9, backgroundColor: colors.amberBg },
  unread: {
    minWidth: 24,
    height: 24,
    paddingHorizontal: 6,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primary,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  empty: {
    gap: 10,
    padding: 20,
    borderRadius: radius.lg,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: colors.dashed,
  },
});
