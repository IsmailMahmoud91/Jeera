import {
  RecordingPresets,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
  useAudioPlayer,
  useAudioPlayerStatus,
  useAudioRecorder,
  useAudioRecorderState,
} from 'expo-audio';
import * as ImagePicker from 'expo-image-picker';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  FlatList,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button, Field, T } from '@/components/ui';
import { api } from '@/data/api';
import type { ChatMessage, ChatRoom } from '@/data/types';
import { colors, fonts, radius, toArabicDigits } from '@/theme';
import { clockTime, dayLabel } from '@/time';

const POLL_MS = 4000;
/** A voice message stops by itself at this length. */
const MAX_VOICE_S = 120;

/** "٠:٠٧" */
const mmss = (seconds: number) => {
  const s = Math.max(0, Math.round(seconds));
  return toArabicDigits(`${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`);
};

/** One room's conversation: a building's own group or an area's community. */
export default function ChatScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [room, setRoom] = useState<ChatRoom | null | undefined>(undefined);
  const [name, setName] = useState<string | null | undefined>(undefined);
  const [messages, setMessages] = useState<ChatMessage[] | null>(null);
  const [older, setOlder] = useState<ChatMessage[]>([]);
  const [noMore, setNoMore] = useState(false);
  const [text, setText] = useState('');
  const [imageUri, setImageUri] = useState<string | null>(null);
  const [replyTo, setReplyTo] = useState<ChatMessage | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const loadingOlder = useRef(false);

  useEffect(() => {
    let alive = true;
    api
      .listChatRooms()
      .then((rooms) => alive && setRoom(rooms.find((r) => r.id === id) ?? null))
      .catch(() => alive && setRoom(null));
    api
      .getDisplayName()
      .then((n) => alive && setName(n))
      .catch(() => alive && setName(null));
    return () => {
      alive = false;
    };
  }, [id]);

  const refresh = useCallback(async () => {
    try {
      const latest = await api.getChatMessages(id);
      setMessages(latest);
      setError((e) => (e === OFFLINE ? null : e));
    } catch {
      setMessages((current) => current ?? []);
      setError(OFFLINE);
    }
  }, [id]);

  // One recorder and one player for the whole screen.
  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const recording = useAudioRecorderState(recorder, 250);
  const player = useAudioPlayer(null);
  const playback = useAudioPlayerStatus(player);
  const [playingId, setPlayingId] = useState<string | null>(null);
  const [preparing, setPreparing] = useState(false);

  // When a voice message reaches its end, its button goes back to "play".
  useEffect(() => {
    if (playback.didJustFinish) setPlayingId(null);
  }, [playback.didJustFinish]);

  const stopRecording = useCallback(
    async (send: boolean) => {
      const seconds = recording.durationMillis / 1000;
      try {
        await recorder.stop();
        // Hand the speaker back, so playback is not routed to the earpiece.
        await setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true }).catch(() => undefined);
      } catch {
        setError('التسجيل ما اتحفظش. جرّب تاني.');
        return;
      }
      const uri = recorder.uri;
      if (!send || seconds < 1 || !uri) return;
      setSending(true);
      setError(null);
      try {
        await api.sendChatMessage(id, { audioUri: uri, audioSeconds: seconds, replyToId: replyTo?.id });
        setReplyTo(null);
        await refresh();
      } catch {
        setError('الرسالة الصوتية ما اتبعتتش. اتأكد من النت وجرّب تاني.');
      } finally {
        setSending(false);
      }
    },
    [id, recorder, recording.durationMillis, replyTo, refresh],
  );

  // Stop and send by itself at the limit, so a forgotten recording does not run on.
  useEffect(() => {
    if (recording.isRecording && recording.durationMillis >= MAX_VOICE_S * 1000) stopRecording(true);
  }, [recording.isRecording, recording.durationMillis, stopRecording]);

  // Check for new messages while the screen is in front.
  useFocusEffect(
    useCallback(() => {
      if (!room) return;
      refresh();
      const timer = setInterval(refresh, POLL_MS);
      return () => clearInterval(timer);
    }, [room, refresh]),
  );

  const back = () => (router.canGoBack() ? router.back() : router.replace('/chats'));

  if (room === undefined || name === undefined) return <SafeAreaView style={styles.safe} />;

  if (room === null) {
    return (
      <SafeAreaView style={[styles.safe, styles.centered]}>
        <T weight="bold" size={22} center>
          الشات ده مش متاح ليك
        </T>
        <T color={colors.muted} center>
          لازم تكون عضو متقبل في العمارة عشان تدخل شاتها.
        </T>
        <Button label="رجوع" variant="secondary" onPress={back} />
      </SafeAreaView>
    );
  }

  if (name === null) return <NamePrompt onSaved={setName} onBack={back} />;

  // The newest page is refreshed on a timer; pages loaded by scrolling up are kept below it.
  const latest = messages ?? [];
  const oldestLatest = latest.length ? latest[latest.length - 1].createdAt : Infinity;
  const all = [...latest, ...older.filter((m) => m.createdAt < oldestLatest)];

  const loadOlder = async () => {
    if (loadingOlder.current || noMore || all.length === 0) return;
    loadingOlder.current = true;
    try {
      const page = await api.getChatMessages(id, all[all.length - 1].createdAt);
      if (page.length === 0) setNoMore(true);
      else setOlder((current) => [...current, ...page]);
    } catch {
      // Scrolling up again retries.
    } finally {
      loadingOlder.current = false;
    }
  };

  const pickImage = async () => {
    setError(null);
    try {
      const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.6 });
      if (!result.canceled && result.assets[0]) setImageUri(result.assets[0].uri);
    } catch {
      setError('ما قدرناش نفتح الصور. جرّب تاني.');
    }
  };

  const startRecording = async () => {
    if (preparing || recording.isRecording) return;
    setError(null);
    setPreparing(true);
    try {
      const permission = await requestRecordingPermissionsAsync();
      if (!permission.granted) {
        setError('جيرة محتاجة إذن الميكروفون عشان تسجّل. اسمح بيه من إعدادات الموبايل.');
        return;
      }
      player.pause();
      setPlayingId(null);
      await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
      await recorder.prepareToRecordAsync();
      recorder.record();
    } catch {
      setError('ما قدرناش نبدأ التسجيل. جرّب تاني.');
    } finally {
      setPreparing(false);
    }
  };

  const togglePlay = (message: ChatMessage) => {
    if (!message.audioUrl) return;
    if (playingId === message.id) {
      player.pause();
      setPlayingId(null);
      return;
    }
    player.replace({ uri: message.audioUrl });
    player.play();
    setPlayingId(message.id);
  };

  const canSend = (text.trim() !== '' || imageUri !== null) && !sending;
  // With nothing typed and no picture chosen, the send button becomes a microphone.
  const showMic = text.trim() === '' && imageUri === null;

  const send = async () => {
    if (!canSend) return;
    setSending(true);
    setError(null);
    try {
      await api.sendChatMessage(id, {
        body: text,
        imageUri: imageUri ?? undefined,
        replyToId: replyTo?.id,
      });
      setText('');
      setImageUri(null);
      setReplyTo(null);
      await refresh();
    } catch {
      setError('الرسالة ما اتبعتتش. اتأكد من النت وجرّب تاني.');
    } finally {
      setSending(false);
    }
  };

  const remove = async (message: ChatMessage) => {
    if (!confirmDelete) return setConfirmDelete(true);
    setConfirmDelete(false);
    setSelected(null);
    try {
      await api.deleteChatMessage(message.id);
      setOlder((current) => current.map((m) => (m.id === message.id ? { ...m, deleted: true, body: '' } : m)));
      await refresh();
    } catch {
      setError('ما قدرناش نمسح الرسالة. جرّب تاني.');
    }
  };

  return (
    <SafeAreaView style={styles.safe}>
      {/* The app draws edge to edge, so Android no longer resizes the screen for the keyboard by itself. */}
      <KeyboardAvoidingView behavior={Platform.OS === 'web' ? undefined : 'padding'} style={{ flex: 1 }}>
        <View style={styles.header}>
          <Pressable accessibilityRole="button" accessibilityLabel="رجوع" onPress={back} style={styles.headerBack}>
            <T weight="semi" size={22} color={colors.primary}>
              ‹
            </T>
          </Pressable>
          <View style={{ flex: 1, minWidth: 0 }}>
            <T weight="semi" size={17} numberOfLines={1}>
              {room.title}
            </T>
            <T size={13} color={colors.muted} numberOfLines={1}>
              {room.kind === 'area' ? `كوميونتي المنطقة · ${room.subtitle}` : `شات العمارة · ${room.subtitle}`}
            </T>
          </View>
        </View>

        {messages && all.length === 0 ? (
          <View style={styles.empty}>
            <T color={colors.muted} center>
              لسه مفيش رسايل. ابدأ انت وسلّم على جيرانك.
            </T>
          </View>
        ) : (
          <FlatList
            inverted
            data={all}
            keyExtractor={(m) => m.id}
            contentContainerStyle={styles.messages}
            onEndReached={loadOlder}
            onEndReachedThreshold={0.4}
            keyboardShouldPersistTaps="handled"
            renderItem={({ item, index }) => {
              // The list is newest first, so the message before this one in time is the next index.
              const previous = all[index + 1];
              const newDay = !previous || dayLabel(previous.createdAt) !== dayLabel(item.createdAt);
              return (
                <View>
                  {newDay ? (
                    <T size={12} color={colors.muted} center style={styles.day}>
                      {dayLabel(item.createdAt)}
                    </T>
                  ) : null}
                  <Bubble
                    message={item}
                    open={selected === item.id}
                    confirmDelete={confirmDelete}
                    playing={playingId === item.id && playback.playing}
                    position={playingId === item.id ? playback.currentTime : 0}
                    onTogglePlay={() => togglePlay(item)}
                    onPress={() => {
                      setConfirmDelete(false);
                      setSelected(selected === item.id ? null : item.id);
                    }}
                    onReply={() => {
                      setReplyTo(item);
                      setSelected(null);
                    }}
                    onDelete={() => remove(item)}
                  />
                </View>
              );
            }}
          />
        )}

        {error ? (
          <T size={13} color={colors.danger} center style={{ paddingHorizontal: 16, paddingBottom: 6 }}>
            {error}
          </T>
        ) : null}

        {replyTo ? (
          <View style={styles.pending}>
            <View style={{ flex: 1, minWidth: 0 }}>
              <T weight="semi" size={13} color={colors.primary}>
                {`رد على ${replyTo.mine ? 'رسالتك' : replyTo.senderName}`}
              </T>
              <T size={13} color={colors.muted} numberOfLines={1}>
                {replyTo.audioSeconds ? 'رسالة صوتية' : replyTo.body || 'صورة'}
              </T>
            </View>
            <CloseButton label="الغي الرد" onPress={() => setReplyTo(null)} />
          </View>
        ) : null}

        {imageUri ? (
          <View style={styles.pending}>
            <Image source={{ uri: imageUri }} accessibilityLabel="الصورة اللي هتتبعت" style={styles.thumb} />
            <T size={13} color={colors.muted} style={{ flex: 1 }}>
              صورة جاهزة للإرسال
            </T>
            <CloseButton label="شيل الصورة" onPress={() => setImageUri(null)} />
          </View>
        ) : null}

        {recording.isRecording ? (
          <View style={styles.composer}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="الغي التسجيل"
              onPress={() => stopRecording(false)}
              style={styles.cancelRecording}
            >
              <T weight="semi" size={15} color={colors.danger} center>
                الغي
              </T>
            </Pressable>
            <View style={styles.recording} accessibilityLiveRegion="polite">
              <View style={styles.recordingDot} />
              <T weight="semi" size={16}>
                {`بيسجّل ${mmss(recording.durationMillis / 1000)}`}
              </T>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="ابعت الرسالة الصوتية"
              onPress={() => stopRecording(true)}
              style={styles.send}
            >
              <T weight="semi" size={15} color={colors.onPrimary} center>
                ابعت
              </T>
            </Pressable>
          </View>
        ) : (
          <View style={styles.composer}>
            <Pressable accessibilityRole="button" accessibilityLabel="ابعت صورة" onPress={pickImage} style={styles.attach}>
              <T weight="semi" size={24} color={colors.primary} center>
                +
              </T>
            </Pressable>
            <TextInput
              accessibilityLabel="اكتب رسالة"
              value={text}
              onChangeText={setText}
              placeholder="اكتب رسالة"
              placeholderTextColor={colors.muted}
              multiline
              maxLength={2000}
              style={styles.input}
            />
            {showMic ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="سجّل رسالة صوتية"
                disabled={preparing || sending}
                onPress={startRecording}
                style={[styles.send, (preparing || sending) && { opacity: 0.45 }]}
              >
                <T weight="semi" size={15} color={colors.onPrimary} center>
                  سجّل
                </T>
              </Pressable>
            ) : (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="ابعت"
                accessibilityState={{ disabled: !canSend }}
                disabled={!canSend}
                onPress={send}
                style={[styles.send, !canSend && { opacity: 0.45 }]}
              >
                <T weight="semi" size={15} color={colors.onPrimary} center>
                  ابعت
                </T>
              </Pressable>
            )}
          </View>
        )}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const OFFLINE = 'مفيش اتصال. هنحاول تاني لوحدنا.';

function CloseButton({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={styles.close}>
      <T weight="semi" size={20} color={colors.muted} center>
        ×
      </T>
    </Pressable>
  );
}

function Bubble({
  message,
  open,
  confirmDelete,
  playing,
  position,
  onTogglePlay,
  onPress,
  onReply,
  onDelete,
}: {
  message: ChatMessage;
  open: boolean;
  confirmDelete: boolean;
  playing: boolean;
  /** Seconds played so far, when this is the message being played. */
  position: number;
  onTogglePlay: () => void;
  onPress: () => void;
  onReply: () => void;
  onDelete: () => void;
}) {
  const mine = message.mine;
  const fg = mine ? colors.onPrimary : colors.ink;
  const soft = mine ? '#DAD7F3' : colors.muted;
  return (
    // In a right-to-left row the start is the right edge: other people's messages sit
    // there, and the person's own sit on the left, as Arabic chat apps do.
    <View style={[styles.line, mine ? styles.lineMine : styles.lineTheirs]}>
      <Pressable
        accessibilityRole="button"
        accessibilityHint="يفتح اختيارات الرسالة"
        disabled={message.deleted}
        onPress={onPress}
        style={[styles.bubble, mine ? styles.bubbleMine : styles.bubbleTheirs]}
      >
        {!mine ? (
          <T weight="semi" size={13} color={colors.primary}>
            {message.senderTag ? `${message.senderName} · ${message.senderTag}` : message.senderName}
          </T>
        ) : null}
        {message.replyTo && !message.deleted ? (
          <View style={[styles.quote, mine && styles.quoteMine]}>
            <T weight="semi" size={12} color={mine ? colors.onPrimary : colors.primary}>
              {message.replyTo.senderName}
            </T>
            <T size={13} color={soft} numberOfLines={2}>
              {message.replyTo.text}
            </T>
          </View>
        ) : null}
        {message.imageUrl ? (
          <Image source={{ uri: message.imageUrl }} accessibilityLabel="صورة في الرسالة" style={styles.image} />
        ) : null}
        {message.audioSeconds && !message.deleted ? (
          <View style={styles.voice}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={playing ? 'وقّف الرسالة الصوتية' : 'شغّل الرسالة الصوتية'}
              disabled={!message.audioUrl}
              onPress={onTogglePlay}
              style={[styles.play, mine && styles.playMine, !message.audioUrl && { opacity: 0.45 }]}
            >
              <T weight="semi" size={14} color={mine ? colors.primary : colors.onPrimary} center>
                {playing ? 'وقّف' : 'شغّل'}
              </T>
            </Pressable>
            <View style={{ gap: 2 }}>
              <T weight="semi" size={14} color={fg}>
                رسالة صوتية
              </T>
              <T size={13} color={soft}>
                {playing || position > 0
                  ? `${mmss(position)} / ${mmss(message.audioSeconds)}`
                  : mmss(message.audioSeconds)}
              </T>
            </View>
          </View>
        ) : null}
        {message.deleted ? (
          <T size={14} color={soft} style={{ fontStyle: 'italic' }}>
            الرسالة دي اتمسحت
          </T>
        ) : message.body ? (
          <T size={16} color={fg}>
            {message.body}
          </T>
        ) : null}
        <T size={11} color={soft}>
          {clockTime(message.createdAt)}
        </T>
      </Pressable>
      {open && !message.deleted ? (
        <View style={styles.actions}>
          <Pressable accessibilityRole="button" onPress={onReply} style={styles.action}>
            <T weight="semi" size={14} color={colors.primary}>
              رد
            </T>
          </Pressable>
          {message.canDelete ? (
            <Pressable accessibilityRole="button" onPress={onDelete} style={styles.action}>
              <T weight="semi" size={14} color={colors.danger}>
                {confirmDelete ? 'متأكد؟ امسح' : 'امسح'}
              </T>
            </Pressable>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

/** Asked once, before the first message: phone numbers are never shown to neighbours. */
function NamePrompt({ onSaved, onBack }: { onSaved: (name: string) => void; onBack: () => void }) {
  const [value, setValue] = useState('');
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const ok = value.trim().length >= 2;

  const save = async () => {
    if (!ok || busy) return;
    setBusy(true);
    setFailed(false);
    try {
      onSaved(await api.setDisplayName(value));
    } catch {
      setFailed(true);
      setBusy(false);
    }
  };

  return (
    <SafeAreaView style={[styles.safe, { padding: 20, gap: 16 }]}>
      <Pressable accessibilityRole="button" onPress={onBack} style={{ minHeight: 44, justifyContent: 'center' }}>
        <T weight="semi" size={15} color={colors.primary}>
          ‹ رجوع
        </T>
      </Pressable>
      <T weight="bold" size={26}>
        جيرانك يعرفوك باسم إيه؟
      </T>
      <T color={colors.muted}>الاسم ده بيظهر جنب رسايلك. رقم موبايلك مش بيظهر لحد.</T>
      <Field label="الاسم" value={value} onChangeText={setValue} placeholder="مثال: م. أحمد" maxLength={40} />
      {failed ? (
        <T size={13} color={colors.danger}>
          الاسم ما اتحفظش. اتأكد من النت وجرّب تاني.
        </T>
      ) : null}
      <Button label="ادخل الشات" onPress={save} disabled={!ok || busy} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg, direction: 'rtl' },
  centered: { padding: 24, gap: 12, justifyContent: 'center' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  headerBack: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  messages: { paddingHorizontal: 14, paddingVertical: 12, gap: 8 },
  day: { marginVertical: 8 },
  // Kept outside the inverted list, which would flip it differently on each platform.
  empty: { flex: 1, padding: 24, justifyContent: 'flex-end' },
  line: { maxWidth: '84%', gap: 4 },
  lineTheirs: { alignSelf: 'flex-start', alignItems: 'flex-start' },
  lineMine: { alignSelf: 'flex-end', alignItems: 'flex-end' },
  bubble: { gap: 4, paddingVertical: 8, paddingHorizontal: 12, borderRadius: radius.md },
  bubbleTheirs: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border },
  bubbleMine: { backgroundColor: colors.primary },
  quote: {
    paddingVertical: 4,
    paddingHorizontal: 8,
    borderRadius: 10,
    backgroundColor: colors.mint,
    borderStartWidth: 3,
    borderStartColor: colors.primary,
  },
  quoteMine: { backgroundColor: 'rgba(255, 255, 255, 0.16)', borderStartColor: colors.light },
  image: { width: 220, height: 165, borderRadius: 12, backgroundColor: colors.mint },
  actions: { flexDirection: 'row', gap: 6 },
  action: {
    minHeight: 44,
    paddingHorizontal: 16,
    borderRadius: 22,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    justifyContent: 'center',
  },
  pending: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 8,
    backgroundColor: colors.mint,
  },
  thumb: { width: 44, height: 44, borderRadius: 10 },
  voice: { flexDirection: 'row', alignItems: 'center', gap: 10, minWidth: 170 },
  play: {
    width: 56,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  playMine: { backgroundColor: colors.surface },
  recording: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, minHeight: 46 },
  recordingDot: { width: 12, height: 12, borderRadius: 6, backgroundColor: colors.danger },
  cancelRecording: {
    minHeight: 46,
    paddingHorizontal: 16,
    borderRadius: 23,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    justifyContent: 'center',
  },
  close: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  composer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    backgroundColor: colors.surface,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  attach: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: colors.mint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  input: {
    flex: 1,
    minWidth: 0,
    minHeight: 46,
    maxHeight: 120,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 23,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    backgroundColor: colors.bg,
    color: colors.ink,
    fontFamily: fonts.regular,
    fontSize: 16,
    textAlign: 'right',
    writingDirection: 'rtl',
  },
  send: {
    minHeight: 46,
    paddingHorizontal: 16,
    borderRadius: 23,
    backgroundColor: colors.primary,
    justifyContent: 'center',
  },
});
