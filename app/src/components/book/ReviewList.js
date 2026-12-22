import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { colors, fonts, radius } from '../../theme';
import { StarRating } from './StarRating';

function ReviewItem({ review }) {
  const name = review.nickname || '익명';
  return (
    <View style={styles.card}>
      <View style={styles.header}>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>{name.charAt(0).toUpperCase()}</Text>
        </View>
        <Text style={styles.nickname} numberOfLines={1}>{name}</Text>
        <StarRating rating={review.rating} showValue={false} size={12} />
      </View>
      {!!review.content && <Text style={styles.content}>{review.content}</Text>}
    </View>
  );
}

export default function ReviewList({ reviews }) {
  return (
    <View style={styles.section}>
      <View style={styles.titleRow}>
        <Text style={styles.sectionTitle}>리뷰</Text>
        {reviews.length > 0 && <Text style={styles.count}>{reviews.length}</Text>}
      </View>
      {reviews.length === 0
        ? <Text style={styles.empty}>아직 리뷰가 없어요. 첫 리뷰를 남겨 보세요.</Text>
        : reviews.map((review) => <ReviewItem key={review.id} review={review} />)}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: 10 },
  titleRow: { flexDirection: 'row', alignItems: 'baseline', gap: 8 },
  sectionTitle: { fontSize: 20, lineHeight: 28, fontFamily: fonts.serif, fontWeight: '700', color: colors.text },
  count: { fontSize: 14, fontWeight: '700', color: colors.textMuted },
  empty: { color: colors.textMuted, fontSize: 13, paddingVertical: 12 },
  card: {
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    padding: 14,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 8,
  },
  header: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  avatar: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: colors.backgroundSubtle,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { fontSize: 12, fontWeight: '700', color: colors.textSecondary },
  nickname: { flex: 1, fontSize: 13, fontWeight: '700', color: colors.text },
  content: { fontSize: 14, color: colors.textSecondary, lineHeight: 22 },
});
