import React, { useState } from 'react';
import { StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { colors, radius } from '../../theme';
import Section from './Section';

/** 키워드 입력 + 태그 목록 (태그를 누르면 삭제) */
export default function KeywordInput({ keywords, onChange, max }) {
  const [input, setInput] = useState('');
  const full = keywords.length >= max;

  const add = () => {
    const keyword = input.trim();
    if (!keyword || full) return;
    if (!keywords.includes(keyword)) onChange([...keywords, keyword]);
    setInput('');
  };

  const remove = (keyword) => onChange(keywords.filter((k) => k !== keyword));

  return (
    <Section label={`키워드 (최대 ${max}개)`}>
      <View style={styles.inputRow}>
        <TextInput
          style={styles.input}
          value={input}
          onChangeText={setInput}
          placeholder="키워드 입력 후 추가"
          placeholderTextColor={colors.textMuted}
          onSubmitEditing={add}
          returnKeyType="done"
          blurOnSubmit={false}
        />
        <TouchableOpacity
          style={[styles.addBtn, full && styles.addBtnDisabled]}
          onPress={add}
          disabled={full}
        >
          <Text style={styles.addBtnText}>추가</Text>
        </TouchableOpacity>
      </View>
      {keywords.length > 0 && (
        <View style={styles.tagRow}>
          {keywords.map((keyword) => (
            <TouchableOpacity
              key={keyword}
              style={styles.tag}
              onPress={() => remove(keyword)}
              accessibilityLabel={`${keyword} 삭제`}
            >
              <Text style={styles.tagText}>{keyword} ✕</Text>
            </TouchableOpacity>
          ))}
        </View>
      )}
    </Section>
  );
}

const styles = StyleSheet.create({
  inputRow: { flexDirection: 'row', gap: 8 },
  input: {
    flex: 1,
    backgroundColor: colors.card,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: colors.text,
  },
  addBtn: {
    backgroundColor: colors.primary,
    borderRadius: radius.md,
    paddingHorizontal: 16,
    justifyContent: 'center',
  },
  addBtnDisabled: { backgroundColor: colors.border },
  addBtnText: { color: colors.white, fontWeight: '700', fontSize: 14 },
  tagRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10 },
  tag: {
    backgroundColor: colors.primarySoft,
    borderRadius: 16,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: colors.primarySoftBorder,
  },
  tagText: { color: colors.primary, fontSize: 13, fontWeight: '600' },
});
