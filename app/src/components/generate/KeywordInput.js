import React, { useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { colors, radius } from '../../theme';
import { inputStyle } from '../common/FormField';
import IconButton from '../common/IconButton';
import PressableScale from '../common/PressableScale';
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
    <Section label="키워드" hint={`${keywords.length}/${max}`}>
      <View style={styles.inputRow}>
        <TextInput
          style={styles.input}
          value={input}
          onChangeText={setInput}
          placeholder={full ? '키워드를 모두 채웠어요' : '예: 우체부, 유언, 반송'}
          placeholderTextColor={colors.tabInactive}
          onSubmitEditing={add}
          returnKeyType="done"
          blurOnSubmit={false}
          editable={!full}
        />
        <IconButton
          icon="plus"
          label="키워드 추가"
          size={46}
          color={colors.textInverse}
          style={styles.addBtn}
          onPress={add}
          disabled={full || !input.trim()}
        />
      </View>
      {keywords.length > 0 && (
        <View style={styles.tagRow}>
          {keywords.map((keyword) => (
            <PressableScale
              key={keyword}
              style={styles.tag}
              onPress={() => remove(keyword)}
              accessibilityLabel={`${keyword} 삭제`}
            >
              <Text style={styles.tagText}>{keyword}</Text>
              <Feather name="x" size={13} color={colors.textInverse} />
            </PressableScale>
          ))}
        </View>
      )}
    </Section>
  );
}

const styles = StyleSheet.create({
  inputRow: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  input: { ...inputStyle, flex: 1, backgroundColor: colors.background },
  addBtn: { backgroundColor: colors.text },
  tagRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  tag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.text,
    borderRadius: radius.pill,
    paddingLeft: 14,
    paddingRight: 10,
    height: 34,
  },
  tagText: { color: colors.textInverse, fontSize: 13, fontWeight: '600' },
});
