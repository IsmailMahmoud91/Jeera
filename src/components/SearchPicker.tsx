import { useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';

import { Icon } from '@/components/Icon';
import { Button, OptionRow, T } from '@/components/ui';
import { normalize, searchWords } from '@/data/normalize';
import { colors, fonts, radius } from '@/theme';

const SHOWN = 6;

export interface Choice {
  id: string;
  name: string;
  nameEn?: string;
  also?: string;
}

/** Whether what was typed names this choice, in Arabic or English. */
export const matchesChoice = (d: Choice, text: string) => {
  const words = searchWords(text);
  const hay = normalize(`${d.name} ${d.nameEn ?? ''} ${d.also ?? ''}`);
  return words.length > 0 && words.every((w) => hay.includes(w));
};

/**
 * Pick one thing from a long list: a few are shown, and typing narrows them.
 * `noneLabel` is the choice for "none of them"; leave it out when one must be picked.
 */
export function SearchPicker({
  choices,
  value,
  onChange,
  noneLabel,
  label,
  placeholder,
  onAdd,
}: {
  choices: Choice[];
  value?: string;
  onChange: (id?: string) => void;
  noneLabel?: string;
  /** What is being looked for, for screen readers. */
  label: string;
  placeholder: string;
  /** Offered when nothing matches what was typed. */
  onAdd?: (text: string) => Promise<void>;
}) {
  const [text, setText] = useState('');
  const [adding, setAdding] = useState<'busy' | 'failed' | null>(null);

  const add = async () => {
    if (!onAdd || adding === 'busy') return;
    setAdding('busy');
    try {
      await onAdd(text.trim());
      setText('');
      setAdding(null);
    } catch {
      setAdding('failed');
    }
  };

  const found = text.trim() ? choices.filter((d) => matchesChoice(d, text)) : choices;
  // The chosen one stays in view even when it is far down the list.
  const chosen = choices.find((d) => d.id === value);
  const shown = [...(chosen ? [chosen] : []), ...found.filter((d) => d.id !== value)].slice(0, SHOWN);

  return (
    <View style={{ gap: 8 }}>
      <View style={styles.box}>
        <Icon name="search" size={20} color={colors.muted} />
        <TextInput
          accessibilityLabel={label}
          value={text}
          onChangeText={setText}
          placeholder={placeholder}
          placeholderTextColor={colors.muted}
          style={styles.input}
        />
      </View>
      <View style={styles.grid}>
        {noneLabel ? (
          <OptionRow label={noneLabel} selected={!value} onPress={() => onChange(undefined)} style={styles.half} />
        ) : null}
        {shown.map((d) => (
          <OptionRow
            key={d.id}
            label={d.name}
            hint={d.nameEn !== d.name ? d.nameEn : undefined}
            selected={value === d.id}
            onPress={() => onChange(d.id)}
            style={styles.half}
          />
        ))}
      </View>
      {text.trim() && found.length === 0 ? (
        <View style={{ gap: 8 }}>
          <T size={13} color={colors.muted}>
            مفيش حاجة بالاسم ده عندنا لسه.
          </T>
          {onAdd && text.trim().length >= 2 ? (
            <Button
              label={`ضيف «${text.trim()}»`}
              variant="secondary"
              onPress={add}
              disabled={adding === 'busy'}
            />
          ) : null}
          {adding === 'failed' ? (
            <T size={13} color={colors.danger}>
              الاسم ما اتضافش. اتأكد من النت ومن إنه حروف وأرقام بس، وجرّب تاني.
            </T>
          ) : null}
        </View>
      ) : found.length > shown.length ? (
        <T size={13} color={colors.muted}>
          اكتب الاسم عشان تلاقي الباقي.
        </T>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    height: 48,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    backgroundColor: colors.surface,
  },
  input: {
    flex: 1,
    minWidth: 0,
    height: 44,
    color: colors.ink,
    fontFamily: fonts.regular,
    fontSize: 15,
    textAlign: 'right',
    writingDirection: 'rtl',
  },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  // Two to a row where they fit, one to a row inside a narrow card.
  half: { flexBasis: '47%', minWidth: 140, flexGrow: 1 },
});
