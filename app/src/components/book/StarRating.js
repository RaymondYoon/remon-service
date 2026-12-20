import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { colors } from '../../theme';

const MAX_STARS = 5;

const starText = (rating) => {
  const full = Math.max(0, Math.min(MAX_STARS, Math.round(rating ?? 0)));
  return '⭐'.repeat(full) + '☆'.repeat(MAX_STARS - full);
};

/** 평균 평점 표시 (별 + 숫자) */
export function StarRating({ rating, showValue = true, size = 18, style }) {
  const hasRating = typeof rating === 'number' && rating > 0;
  return (
    <Text style={[{ fontSize: size }, style]}>
      {starText(rating)}
      {showValue && <Text style={styles.value}> {hasRating ? rating.toFixed(1) : '평점 없음'}</Text>}
    </Text>
  );
}

/** 별점 선택 (1~5) */
export function StarPicker({ value, onChange }) {
  return (
    <View style={styles.picker}>
      {Array.from({ length: MAX_STARS }, (_, i) => i + 1).map((n) => (
        <TouchableOpacity
          key={n}
          onPress={() => onChange(n)}
          hitSlop={{ top: 8, bottom: 8, left: 4, right: 4 }}
          accessibilityRole="button"
          accessibilityLabel={`별점 ${n}점`}
        >
          <Text style={styles.pickerStar}>{n <= value ? '⭐' : '☆'}</Text>
        </TouchableOpacity>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  value: { fontSize: 14, color: colors.textMuted },
  picker: { flexDirection: 'row', gap: 6 },
  pickerStar: { fontSize: 26 },
});
