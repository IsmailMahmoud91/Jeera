import * as Clipboard from 'expo-clipboard';
import * as Linking from 'expo-linking';
import { useEffect, useRef, useState } from 'react';
import * as IntentLauncher from 'expo-intent-launcher';
import { AppState, Platform, StyleSheet, View } from 'react-native';

import { Button, Card, Field, T } from '@/components/ui';
import { findInvite, parseInvite } from '@/data/invite';
import { setPendingInvite, usePendingInvite } from '@/state/createDraft';
import { colors } from '@/theme';

/**
 * WhatsApp has no way for an app to create a group for someone, so the first
 * resident makes it by hand. This walks them through it: a ready group name to
 * copy, a button into WhatsApp, the three taps to do there, and a paste button
 * for the invite link when they come back.
 *
 * To cut the manual steps: "افتح واتساب" also copies the name, and when the
 * person returns from WhatsApp the copied invite link is picked up by itself.
 */
/**
 * Opens WhatsApp on its own home screen. On Android that means launching the installed
 * app directly, the personal one first and then WhatsApp Business; a web-style link only
 * opens a chat, never the app itself. Throws when neither way works.
 */
async function launchWhatsApp() {
  if (Platform.OS === 'android') {
    for (const packageName of ['com.whatsapp', 'com.whatsapp.w4b']) {
      try {
        IntentLauncher.openApplication(packageName);
        return;
      } catch {
        // Not installed: try the next one.
      }
    }
  }
  await Linking.openURL(Platform.OS === 'ios' ? 'whatsapp://' : 'whatsapp://send');
}

export function CreateGroupGuide({
  groupName,
  inviteLink,
  onChangeInviteLink,
}: {
  groupName: string;
  inviteLink: string;
  onChangeInviteLink: (link: string) => void;
}) {
  const [copied, setCopied] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const wentToWhatsApp = useRef(false);
  const [captured, setCaptured] = useState(false);

  useEffect(() => () => clearTimeout(timer.current), []);

  // Back from WhatsApp: if an invite link is on the clipboard, take it without asking for a paste.
  useEffect(() => {
    const sub = AppState.addEventListener('change', async (state) => {
      if (state !== 'active' || !wentToWhatsApp.current) return;
      try {
        const link = findInvite(await Clipboard.getStringAsync());
        if (link) {
          wentToWhatsApp.current = false;
          onChangeInviteLink(link);
          setCaptured(true);
          setNote(null);
        }
      } catch {
        // Reading the clipboard can be refused; the paste button is still there.
      }
    });
    return () => sub.remove();
  }, [onChangeInviteLink]);

  // A link shared from WhatsApp's own share menu lands here with no copy or paste.
  const shared = usePendingInvite();
  useEffect(() => {
    if (!shared) return;
    onChangeInviteLink(shared);
    setPendingInvite(null);
    wentToWhatsApp.current = false;
    setCaptured(true);
    setNote(null);
  }, [shared, onChangeInviteLink]);

  const copyName = async () => {
    try {
      await Clipboard.setStringAsync(groupName);
      setCopied(true);
      setNote(null);
      clearTimeout(timer.current);
      timer.current = setTimeout(() => setCopied(false), 2500);
    } catch {
      setNote('ما قدرناش ننسخ الاسم. اكتبه بإيدك في واتساب.');
    }
  };

  const openWhatsApp = async () => {
    setNote(null);
    try {
      // One tap does both: the name is ready to paste as soon as WhatsApp opens.
      await Clipboard.setStringAsync(groupName).catch(() => undefined);
      wentToWhatsApp.current = true;
      await launchWhatsApp();
    } catch {
      setNote('ما قدرناش نفتح واتساب. افتحه بنفسك وارجع هنا بعد ما تعمل المجموعة.');
    }
  };

  const paste = async () => {
    try {
      const link = findInvite(await Clipboard.getStringAsync());
      if (link) {
        onChangeInviteLink(link);
        setNote(null);
      } else {
        setNote('اللي منسوخ عندك مش رابط دعوة واتساب. انسخ الرابط من المجموعة الأول.');
      }
    } catch {
      setNote('ما قدرناش نقرا المنسوخ. اضغط مطوّل على الخانة والصق بإيدك.');
    }
  };

  const linkOk = parseInvite(inviteLink) !== null;

  return (
    <View style={{ gap: 14 }}>
      <Card style={{ gap: 10 }}>
        <T weight="semi" size={13} color={colors.muted}>
          اسم المجموعة المقترح
        </T>
        <T weight="bold" size={16} selectable>
          {groupName}
        </T>
        <View style={styles.row}>
          <Button
            label={copied ? 'اتنسخ' : 'انسخ الاسم'}
            variant="secondary"
            onPress={copyName}
            style={styles.half}
          />
          <Button label="افتح واتساب" onPress={openWhatsApp} style={styles.half} />
        </View>
      </Card>

      <Card style={{ gap: 12 }}>
        <T weight="semi" size={13} color={colors.muted}>
          جوه واتساب
        </T>
        <Step n="١" text="اعمل «مجموعة جديدة»، ضيف أي حد من جيرانك أو من أهلك مؤقتاً، والصق الاسم (منسوخ جاهز)." />
        <Step n="٢" text="من معلومات المجموعة اختار «دعوة عبر رابط»." />
        <Step n="٣" text="اضغط «مشاركة الرابط» واختار جيرة، أو «نسخ الرابط» وارجع لجيرة. الرابط هيتحط لوحده." />
        <T size={13} color={colors.muted}>
          اختياري: من «أذونات المجموعة» شغّل «الموافقة على المشاركين الجدد» لو عايز تراجع اللي يدخل من واتساب كمان. جيرة أصلاً ما بتظهرش الرابط إلا بعد موافقتك.
        </T>
        <T size={12} color={colors.muted}>
          الأسماء دي ممكن تختلف شوية حسب نسخة واتساب عندك.
        </T>
      </Card>

      <View style={{ gap: 8 }}>
        <Field
          label="رابط دعوة مجموعة الواتساب"
          ltr
          value={inviteLink}
          onChangeText={onChangeInviteLink}
          placeholder="chat.whatsapp.com/…"
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="url"
          style={linkOk ? { borderColor: colors.primary, borderWidth: 1.5 } : undefined}
        />
        <Button label={linkOk ? 'الرابط مظبوط' : 'الصق الرابط'} variant="secondary" onPress={paste} style={{ minHeight: 46 }} />
      </View>

      {captured && linkOk ? (
        <T size={13} color={colors.primary} weight="semi">
          الرابط وصل من واتساب واتحط لوحده.
        </T>
      ) : null}

      {note ? (
        <T size={13} color={colors.amberFg}>
          {note}
        </T>
      ) : null}
    </View>
  );
}

function Step({ n, text }: { n: string; text: string }) {
  return (
    <View style={styles.step}>
      <View style={styles.badge}>
        <T weight="bold" size={14} color={colors.primary} center>
          {n}
        </T>
      </View>
      <T size={14} style={{ flex: 1 }}>
        {text}
      </T>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 8 },
  half: { flex: 1, minHeight: 48, paddingHorizontal: 8 },
  step: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  badge: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: colors.mint,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
