import React, { useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import { colors, radius } from '../../theme';
import Button from '../common/Button';
import { StarPicker } from './StarRating';

const DEFAULT_RATING = 5;
const MAX_LENGTH = 200;

/**
 * 리뷰 작성 폼.
 * @param onSubmit async ({ rating, content }) => boolean  — true 를 반환하면 입력을 초기화한다
 */
export default function ReviewForm({ onSubmit }) {
  const [rating, setRating] = useState(DEFAULT_RATING);
  const [content, setContent] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async () => {
    if (submitting) return;
    setSubmitting(true);
    const ok = await onSubmit({ rating, content: content.trim() });
    setSubmitting(false);
    if (ok) {
      setRating(DEFAULT_RATING);
      setContent('');
    }
  };

  return (
    <View style={styles.form}>
      <Text style={styles.title}>리뷰 작성</Text>
      <StarPicker value={rating} onChange={setRating} />
      <TextInput
        style={styles.input}
        placeholder="한 줄 리뷰를 남겨보세요"
        placeholderTextColor={colors.textMuted}
        value={content}
        onChangeText={setContent}
        maxLength={MAX_LENGTH}
      />
      <Button title="리뷰 등록" onPress={handleSubmit} loading={submitting} size="sm" style={styles.submit} />
    </View>
  );
}

const styles = StyleSheet.create({
  form: {
    marginTop: 8,
    gap: 10,
    backgroundColor: colors.card,
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: colors.border,
  },
  title: { fontSize: 16, fontWeight: '800', color: colors.text },
  input: {
    backgroundColor: colors.background,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: colors.text,
  },
  submit: { paddingVertical: 12 },
});
