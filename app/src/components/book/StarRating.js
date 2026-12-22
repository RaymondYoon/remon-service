import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { FontAwesome } from '@expo/vector-icons';
import { colors } from '../../theme';

const MAX_STARS = 5;
const STARS = Array.from({ length: MAX_STARS }, (_, i) => i + 1);

/** 평균 평점 표시 (별 + 숫자) */
export function StarRating({ rating, showValue = true, size = 16, style }) {
  const hasRating = typeof rating === 'number' && rating > 0;
  const full = Math.max(0, Math.min(MAX_STARS, Math.round(rating ?? 0)));
  return (
    <View style={[styles.row, style]}>
      {STARS.map((n) => (
        <FontAwesome
          key={n}
          name={n <= full ? 'star' : 'star-o'}
          size={size}
          color={n <= full ? colors.rating : colors.borderStrong}
        />
      ))}
      {showValue && <Text style={styles.value}>{hasRating ? rating.toFixed(1) : '평점 없음'}</Text>}
    </View>
  );
}

/** 별점 선택 (1~5) */
export function StarPicker({ value, onChange }) {
  return (
    <View style={styles.picker}>
      {STARS.map((n) => (
        <Pressable
          key={n}
          onPress={() => onChange(n)}
          hitSlop={{ top: 8, bottom: 8, left: 4, right: 4 }}
          accessibilityRole="button"
          accessibilityLabel={`별점 ${n}점`}
        >
          <FontAwesome
            name={n <= value ? 'star' : 'star-o'}
            size={28}
            color={n <= value ? colors.rating : colors.borderStrong}
          />
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  value: { fontSize: 13, color: colors.textMuted, marginLeft: 6, fontWeight: '600' },
  picker: { flexDirection: 'row', gap: 8 },
});
