import React, { useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import { colors, radius } from '../../theme';
import Button from '../common/Button';
import { inputStyle } from '../common/FormField';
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
      <Text style={styles.title}>이 책은 어땠나요?</Text>
      <StarPicker value={rating} onChange={setRating} />
      <TextInput
        style={styles.input}
        placeholder="한 줄 리뷰를 남겨보세요"
        placeholderTextColor={colors.tabInactive}
        value={content}
        onChangeText={setContent}
        maxLength={MAX_LENGTH}
      />
      <Button title="리뷰 등록" onPress={handleSubmit} loading={submitting} variant="dark" />
    </View>
  );
}

const styles = StyleSheet.create({
  form: {
    gap: 12,
    backgroundColor: colors.card,
    borderRadius: radius.xl,
    padding: 18,
    borderWidth: 1,
    borderColor: colors.border,
  },
  title: { fontSize: 14, fontWeight: '700', color: colors.text },
  input: { ...inputStyle, backgroundColor: colors.background },
});
