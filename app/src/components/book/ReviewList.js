import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { colors, radius } from '../../theme';
import { StarRating } from './StarRating';

function ReviewItem({ review }) {
  return (
    <View style={styles.card}>
      <View style={styles.header}>
        <Text style={styles.nickname}>{review.nickname || '익명'}</Text>
        <StarRating rating={review.rating} showValue={false} size={13} />
      </View>
      {!!review.content && <Text style={styles.content}>{review.content}</Text>}
    </View>
  );
}

export default function ReviewList({ reviews }) {
  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>
        리뷰{reviews.length > 0 ? ` (${reviews.length})` : ''}
      </Text>
      {reviews.length === 0
        ? <Text style={styles.empty}>아직 리뷰가 없습니다.</Text>
        : reviews.map((review) => <ReviewItem key={review.id} review={review} />)}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { marginTop: 8, gap: 10 },
  sectionTitle: { fontSize: 16, fontWeight: '800', color: colors.text },
  empty: { color: colors.textMuted, fontSize: 14, textAlign: 'center', paddingVertical: 16 },
  card: {
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    padding: 14,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 6,
  },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  nickname: { fontSize: 13, fontWeight: '700', color: colors.text },
  content: { fontSize: 14, color: colors.text, lineHeight: 20 },
});
