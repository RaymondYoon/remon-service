import React from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import { colors, radius } from '../../theme';

/** 라벨 + 입력창 (+ 하단 안내 문구). 나머지 props 는 TextInput 으로 전달된다. */
export default function FormField({ label, hint, hintTone = 'muted', style, ...inputProps }) {
  return (
    <View style={style}>
      {!!label && <Text style={styles.label}>{label}</Text>}
      <TextInput style={styles.input} placeholderTextColor={colors.tabInactive} {...inputProps} />
      {!!hint && <Text style={[styles.hint, HINT_TONES[hintTone]]}>{hint}</Text>}
    </View>
  );
}

const HINT_TONES = {
  muted: { color: colors.textMuted },
  warn: { color: colors.danger },
  ok: { color: colors.success },
};

export const inputStyle = {
  backgroundColor: colors.card,
  borderWidth: 1,
  borderColor: colors.border,
  borderRadius: radius.md,
  paddingHorizontal: 16,
  paddingVertical: 13,
  fontSize: 15,
  color: colors.text,
};

const styles = StyleSheet.create({
  label: { fontSize: 13, fontWeight: '600', color: colors.text, marginBottom: 8 },
  input: inputStyle,
  hint: { fontSize: 12, marginTop: 6 },
});
