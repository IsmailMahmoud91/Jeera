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
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Avatar, RoomAvatar, toneFor } from '@/components/Avatar';
import { Icon } from '@/components/Icon';
import { Button, Field, T } from '@/components/ui';
import { api } from '@/data/api';
import type { ChatMessage, ChatRoom } from '@/data/types';
import { setOpenRoom } from '@/push';
import { refreshUnread } from '@/state/unread';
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
  const [viewing, setViewing] = useState<string | null>(null);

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
  // The bar follows our own start and stop, not the recorder's delayed status.
  const [recordingOn, setRecordingOn] = useState(false);

  // When a voice message reaches its end, its button goes back to "play".
  useEffect(() => {
    if (playback.didJustFinish) setPlayingId(null);
  }, [playback.didJustFinish]);

  const stopRecording = useCallback(
    async (send: boolean) => {
      const seconds = recording.durationMillis / 1000;
      setRecordingOn(false);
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
      setOpenRoom(room.id);
      refresh();
      const timer = setInterval(refresh, POLL_MS);
      return () => {
        setOpenRoom(null);
        clearInterval(timer);
      };
    }, [room, refresh]),
  );

  // What is on screen has been read: note it whenever something newer shows up.
  const newest = messages?.[0]?.createdAt;
  useEffect(() => {
    if (!room || newest === undefined) return;
    api
      .markRoomRead(room.id)
      .then(refreshUnread)
      .catch(() => undefined);
  }, [room?.id, newest]);

  const toggleMuted = async () => {
    if (!room) return;
    const muted = !room.muted;
    setRoom({ ...room, muted });
    setError(null);
    try {
      await api.setRoomMuted(room.id, muted);
      refreshUnread();
    } catch {
      setRoom({ ...room, muted: !muted });
      setError('التغيير ما اتحفظش. اتأكد من النت وجرّب تاني.');
    }
  };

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
    if (preparing || recordingOn) return;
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
      setRecordingOn(true);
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
          <Pressable accessibilityRole="button" accessibilityLabel="رجوع" onPress={back} style={styles.iconButton}>
            <Icon name="back" color={colors.primary} />
          </Pressable>
          <RoomAvatar kind={room.kind} size={42} />
          <View style={{ flex: 1, minWidth: 0 }}>
            <T weight="semi" size={16} numberOfLines={2}>
              {room.title}
            </T>
            <T size={13} color={colors.muted} numberOfLines={2}>
              {room.kind === 'area' ? `كوميونتي المنطقة · ${room.subtitle}` : `شات العمارة · ${room.subtitle}`}
            </T>
          </View>
          <Pressable
            accessibilityRole="switch"
            aria-checked={!room.muted}
            accessibilityLabel="إشعارات الشات ده"
            onPress={toggleMuted}
            style={styles.iconButton}
          >
            <Icon name={room.muted ? 'bellOff' : 'bell'} color={room.muted ? colors.muted : colors.primary} />
          </Pressable>
        </View>

        {messages && all.length === 0 ? (
          <View style={styles.empty}>
            <RoomAvatar kind={room.kind} size={64} />
            <T weight="semi" size={17} center>
              لسه مفيش رسايل
            </T>
            <T color={colors.muted} center>
              ابدأ انت وسلّم على جيرانك.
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
              // Consecutive messages from one person read as a group: name and picture once.
              const startsGroup =
                newDay || previous.mine !== item.mine || senderKey(previous) !== senderKey(item);
              return (
                <View style={{ marginTop: startsGroup ? 10 : 2 }}>
                  {newDay ? (
                    <View style={styles.day}>
                      <T size={12} weight="medium" color={colors.muted} center>
                        {dayLabel(item.createdAt)}
                      </T>
                    </View>
                  ) : null}
                  <Bubble
                    message={item}
                    startsGroup={startsGroup}
                    open={selected === item.id}
                    confirmDelete={confirmDelete}
                    playing={playingId === item.id && playback.playing}
                    position={playingId === item.id ? playback.currentTime : 0}
                    onTogglePlay={() => togglePlay(item)}
                    onOpenImage={() => item.imageUrl && setViewing(item.imageUrl)}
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
            <Icon name="reply" size={20} color={colors.primary} />
            <View style={{ flex: 1, minWidth: 0 }}>
              <T weight="semi" size={13} color={colors.primary}>
                {`رد على ${replyTo.mine ? 'رسالتك' : replyTo.senderName}`}
              </T>
              <T size={13} color={colors.muted} numberOfLines={1}>
                {replyTo.audioSeconds ? 'رسالة صوتية' : replyTo.body || 'صورة'}
              </T>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="الغي الرد"
              onPress={() => setReplyTo(null)}
              style={styles.iconButton}
            >
              <Icon name="close" size={20} color={colors.muted} />
            </Pressable>
          </View>
        ) : null}

        {imageUri ? (
          <View style={styles.pending}>
            <Image source={{ uri: imageUri }} accessibilityLabel="الصورة اللي هتتبعت" style={styles.thumb} />
            <T size={13} color={colors.muted} style={{ flex: 1 }}>
              صورة جاهزة للإرسال
            </T>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="شيل الصورة"
              onPress={() => setImageUri(null)}
              style={styles.iconButton}
            >
              <Icon name="close" size={20} color={colors.muted} />
            </Pressable>
          </View>
        ) : null}

        {recordingOn ? (
          <View style={styles.composer}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="الغي التسجيل"
              onPress={() => stopRecording(false)}
              style={[styles.round, styles.roundDanger]}
            >
              <Icon name="trash" color={colors.danger} />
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
              style={[styles.round, styles.roundPrimary]}
            >
              <Icon name="send" color={colors.onPrimary} />
            </Pressable>
          </View>
        ) : (
          <View style={styles.composer}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="ابعت صورة"
              onPress={pickImage}
              style={[styles.round, styles.roundSoft]}
            >
              <Icon name="image" color={colors.primary} />
            </Pressable>
            <TextInput
              accessibilityLabel="اكتب رسالة"
              value={text}
              onChangeText={setText}
              placeholder="اكتب رسالة"
              placeholderTextColor={colors.muted}
              multiline
              // A browser opens a two-line box by itself; phones start at one line and grow.
              {...(Platform.OS === 'web' ? { rows: 1 } : null)}
              maxLength={2000}
              style={styles.input}
            />
            {showMic ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="سجّل رسالة صوتية"
                disabled={preparing || sending}
                onPress={startRecording}
                style={[styles.round, styles.roundPrimary, (preparing || sending) && { opacity: 0.45 }]}
              >
                <Icon name="mic" color={colors.onPrimary} />
              </Pressable>
            ) : (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="ابعت"
                accessibilityState={{ disabled: !canSend }}
                disabled={!canSend}
                onPress={send}
                style={[styles.round, styles.roundPrimary, !canSend && { opacity: 0.45 }]}
              >
                <Icon name="send" color={colors.onPrimary} />
              </Pressable>
            )}
          </View>
        )}
      </KeyboardAvoidingView>

      <Modal visible={viewing !== null} transparent animationType="fade" onRequestClose={() => setViewing(null)}>
        <View style={styles.viewer}>
          {viewing ? (
            <Image source={{ uri: viewing }} accessibilityLabel="الصورة بالحجم الكامل" resizeMode="contain" style={styles.viewerImage} />
          ) : null}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="اقفل الصورة"
            onPress={() => setViewing(null)}
            style={styles.viewerClose}
          >
            <Icon name="close" color="#FFFFFF" />
          </Pressable>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const OFFLINE = 'مفيش اتصال. هنحاول تاني لوحدنا.';

/** Tells one sender from another when grouping consecutive messages. */
const senderKey = (m: ChatMessage) => (m.mine ? 'me' : `${m.senderName}|${m.senderTag}`);

// The shape of a voice message: fixed for each message, so it does not jump between refreshes.
const BARS = 26;
const waveform = (seed: string) => {
  let h = 7;
  return Array.from({ length: BARS }, (_, i) => {
    h = (h * 33 + seed.charCodeAt(i % seed.length) + i * 17) >>> 0;
    return 6 + (h % 17);
  });
};

function Bubble({
  message,
  startsGroup,
  open,
  confirmDelete,
  playing,
  position,
  onTogglePlay,
  onOpenImage,
  onPress,
  onReply,
  onDelete,
}: {
  message: ChatMessage;
  /** First of a run of messages from the same person: shows who is talking. */
  startsGroup: boolean;
  open: boolean;
  confirmDelete: boolean;
  playing: boolean;
  /** Seconds played so far, when this is the message being played. */
  position: number;
  onTogglePlay: () => void;
  onOpenImage: () => void;
  onPress: () => void;
  onReply: () => void;
  onDelete: () => void;
}) {
  const mine = message.mine;
  const fg = mine ? colors.onPrimary : colors.ink;
  const soft = mine ? '#DAD7F3' : colors.muted;
  const tone = toneFor(message.senderName);
  const played = message.audioSeconds ? Math.min(1, position / message.audioSeconds) : 0;
  return (
    // In a right-to-left row the start is the right edge: other people's messages sit
    // there with their picture, and the person's own sit on the left, as Arabic chat apps do.
    <View style={[styles.line, mine ? styles.lineMine : styles.lineTheirs]}>
      {!mine ? (
        <View style={styles.avatarSlot}>{startsGroup ? <Avatar name={message.senderName} size={34} /> : null}</View>
      ) : null}
      <View style={[styles.stack, mine ? styles.stackMine : styles.stackTheirs]}>
        <Pressable
          accessibilityRole="button"
          accessibilityHint="يفتح اختيارات الرسالة"
          disabled={message.deleted}
          onPress={onPress}
          style={[
            styles.bubble,
            mine ? styles.bubbleMine : styles.bubbleTheirs,
            startsGroup && (mine ? styles.tailMine : styles.tailTheirs),
            open && styles.bubbleOpen,
          ]}
        >
          {!mine && startsGroup ? (
            <T weight="semi" size={13} color={tone}>
              {message.senderName}
              {message.senderTag ? (
                <T size={12} color={colors.muted}>
                  {` · ${message.senderTag}`}
                </T>
              ) : null}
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
            <Pressable accessibilityRole="imagebutton" accessibilityLabel="افتح الصورة" onPress={onOpenImage}>
              <Image source={{ uri: message.imageUrl }} accessibilityLabel="صورة في الرسالة" style={styles.image} />
            </Pressable>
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
                <Icon name={playing ? 'pause' : 'play'} size={22} color={mine ? colors.primary : colors.onPrimary} />
              </Pressable>
              <View style={{ gap: 4 }}>
                <View style={styles.wave} accessibilityElementsHidden importantForAccessibility="no">
                  {waveform(message.id).map((height, i) => (
                    <View
                      key={i}
                      style={{
                        width: 3,
                        height,
                        borderRadius: 2,
                        backgroundColor:
                          i / BARS < played
                            ? mine
                              ? colors.light
                              : colors.primary
                            : mine
                              ? 'rgba(255, 255, 255, 0.45)'
                              : colors.window,
                      }}
                    />
                  ))}
                </View>
                <T size={12} color={soft}>
                  {playing || position > 0 ? mmss(position) : mmss(message.audioSeconds)}
                </T>
              </View>
            </View>
          ) : null}
          {message.deleted ? (
            <T size={14} color={soft} style={{ fontStyle: 'italic' }}>
              الرسالة دي اتمسحت
            </T>
          ) : message.body ? (
            <T size={16} color={fg} style={{ lineHeight: 24 }}>
              {message.body}
            </T>
          ) : null}
          <T size={11} color={soft} style={styles.time}>
            {clockTime(message.createdAt)}
          </T>
        </Pressable>
        {open && !message.deleted ? (
          <View style={styles.actions}>
            <Pressable accessibilityRole="button" onPress={onReply} style={styles.action}>
              <Icon name="reply" size={18} color={colors.primary} />
              <T weight="semi" size={14} color={colors.primary}>
                رد
              </T>
            </Pressable>
            {message.canDelete ? (
              <Pressable accessibilityRole="button" onPress={onDelete} style={styles.action}>
                <Icon name="trash" size={18} color={colors.danger} />
                <T weight="semi" size={14} color={colors.danger}>
                  {confirmDelete ? 'متأكد؟ امسح' : 'امسح'}
                </T>
              </Pressable>
            ) : null}
          </View>
        ) : null}
      </View>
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
      <Pressable accessibilityRole="button" accessibilityLabel="رجوع" onPress={onBack} style={styles.iconButton}>
        <Icon name="back" color={colors.primary} />
      </Pressable>
      <View style={{ alignItems: 'center', paddingVertical: 8 }}>
        <Avatar name={ok ? value : 'جار'} size={84} />
      </View>
      <T weight="bold" size={26} center>
        جيرانك يعرفوك باسم إيه؟
      </T>
      <T color={colors.muted} center>
        الاسم ده بيظهر جنب رسايلك. رقم موبايلك مش بيظهر لحد.
      </T>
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
    gap: 8,
    paddingHorizontal: 8,
    paddingVertical: 8,
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  iconButton: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  messages: { paddingHorizontal: 12, paddingVertical: 12 },
  day: {
    alignSelf: 'center',
    marginBottom: 10,
    paddingVertical: 4,
    paddingHorizontal: 12,
    borderRadius: 12,
    backgroundColor: colors.mint,
  },
  // Kept outside the inverted list, which would flip it differently on each platform.
  empty: { flex: 1, padding: 24, gap: 8, alignItems: 'center', justifyContent: 'center' },
  line: { flexDirection: 'row', alignItems: 'flex-end', gap: 8 },
  lineTheirs: { justifyContent: 'flex-start' },
  lineMine: { justifyContent: 'flex-end' },
  avatarSlot: { width: 34, alignSelf: 'flex-start' },
  stack: { maxWidth: '78%', gap: 4 },
  stackTheirs: { alignItems: 'flex-start' },
  stackMine: { alignItems: 'flex-end' },
  bubble: { gap: 4, paddingVertical: 8, paddingHorizontal: 12, borderRadius: 18 },
  bubbleTheirs: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border },
  bubbleMine: { backgroundColor: colors.primary },
  // The first bubble of a group points at its sender with one tighter corner.
  tailTheirs: { borderTopStartRadius: 6 },
  tailMine: { borderTopEndRadius: 6 },
  bubbleOpen: { opacity: 0.88 },
  time: { alignSelf: 'flex-end' },
  quote: {
    paddingVertical: 4,
    paddingHorizontal: 8,
    borderRadius: 10,
    backgroundColor: colors.mint,
    borderStartWidth: 3,
    borderStartColor: colors.primary,
  },
  quoteMine: { backgroundColor: 'rgba(255, 255, 255, 0.16)', borderStartColor: colors.light },
  image: { width: 230, height: 172, borderRadius: 12, backgroundColor: colors.mint },
  voice: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  play: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  playMine: { backgroundColor: colors.surface },
  wave: { flexDirection: 'row', alignItems: 'center', gap: 2, height: 24 },
  actions: { flexDirection: 'row', gap: 6 },
  action: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 44,
    paddingHorizontal: 14,
    borderRadius: 22,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  pending: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 6,
    backgroundColor: colors.mint,
  },
  thumb: { width: 44, height: 44, borderRadius: 10 },
  composer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    backgroundColor: colors.surface,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  round: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
  roundPrimary: { backgroundColor: colors.primary },
  roundSoft: { backgroundColor: colors.mint },
  roundDanger: { backgroundColor: colors.dangerBg },
  input: {
    flex: 1,
    minWidth: 0,
    minHeight: 48,
    maxHeight: 120,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.bg,
    color: colors.ink,
    fontFamily: fonts.regular,
    fontSize: 16,
    textAlign: 'right',
    writingDirection: 'rtl',
  },
  recording: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, minHeight: 48 },
  recordingDot: { width: 12, height: 12, borderRadius: 6, backgroundColor: colors.danger },
  viewer: { flex: 1, backgroundColor: 'rgba(12, 10, 32, 0.96)', alignItems: 'center', justifyContent: 'center' },
  viewerImage: { width: '100%', height: '100%' },
  viewerClose: {
    position: 'absolute',
    top: 44,
    end: 16,
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: 'rgba(255, 255, 255, 0.18)',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
