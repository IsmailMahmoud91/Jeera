import * as Clipboard from 'expo-clipboard';
import * as Linking from 'expo-linking';
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button, Card, Field, T } from '@/components/ui';
import { parseInvite } from '@/data/invite';
import { colors } from '@/theme';

/**
 * WhatsApp has no way for an app to create a group for someone, so the first
 * resident makes it by hand. This walks them through it: a ready group name to
 * copy, a button into WhatsApp, the three taps to do there, and a paste button
 * for the invite link when they come back.
 */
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

  useEffect(() => () => clearTimeout(timer.current), []);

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
      await Linking.openURL('whatsapp://');
    } catch {
      setNote('ما قدرناش نفتح واتساب. افتحه بنفسك وارجع هنا بعد ما تعمل المجموعة.');
    }
  };

  const paste = async () => {
    try {
      const text = (await Clipboard.getStringAsync()).trim();
      if (parseInvite(text)) {
        onChangeInviteLink(text);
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
        <Step n="١" text="اعمل «مجموعة جديدة»، ضيف أي حد من جيرانك أو من أهلك مؤقتاً، والصق الاسم." />
        <Step n="٢" text="من معلومات المجموعة افتح «أذونات المجموعة» وشغّل «الموافقة على المشاركين الجدد»." />
        <Step n="٣" text="من معلومات المجموعة اختار «دعوة عبر رابط» وبعدها «نسخ الرابط»." />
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
