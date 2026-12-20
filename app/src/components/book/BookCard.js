import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { colors, radius, shadow } from '../../theme';
import BookCover from './BookCover';

const COVER_WIDTH = 92;
const COVER_HEIGHT = 120;

/**
 * 목록용 책 카드 (홈 / 서재 / 작가 프로필 공용).
 *
 * @param badge       { label, color? }  — 장르·독서 상태 등
 * @param subtitle    제목 아래 한 줄 (작가 등), onSubtitlePress 가 있으면 눌러서 이동
 * @param caption     맨 아래 보조 정보 (평점, 마지막 페이지 등)
 */
function BookCard({ title, coverImageUrl, badge, subtitle, onSubtitlePress, caption, onPress }) {
  const badgeColor = badge?.color ?? colors.primary;
  return (
    <TouchableOpacity style={styles.card} onPress={onPress} activeOpacity={0.88}>
      <BookCover uri={coverImageUrl} width={COVER_WIDTH} height={COVER_HEIGHT} />
      <View style={styles.body}>
        {!!badge?.label && (
          <View style={[styles.badge, { backgroundColor: `${badgeColor}22` }]}>
            <Text style={[styles.badgeText, { color: badgeColor }]}>{badge.label}</Text>
          </View>
        )}
        <Text style={styles.title} numberOfLines={2}>{title || '제목 없음'}</Text>
        {!!subtitle && (
          <TouchableOpacity
            onPress={onSubtitlePress}
            disabled={!onSubtitlePress}
            hitSlop={{ top: 6, bottom: 6, left: 4, right: 4 }}
          >
            <Text style={styles.subtitle} numberOfLines={1}>{subtitle}</Text>
          </TouchableOpacity>
        )}
        {!!caption && <Text style={styles.caption}>{caption}</Text>}
      </View>
    </TouchableOpacity>
  );
}

export default React.memo(BookCard);

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.card,
    borderRadius: radius.xl,
    flexDirection: 'row',
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: colors.border,
    ...shadow(2),
  },
  body: { flex: 1, padding: 14, justifyContent: 'center', gap: 5 },
  badge: {
    alignSelf: 'flex-start',
    borderRadius: radius.sm,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  badgeText: { fontSize: 11, fontWeight: '700' },
  title: { fontSize: 15, fontWeight: '700', color: colors.text, lineHeight: 21 },
  subtitle: { fontSize: 12, color: colors.textMuted },
  caption: { fontSize: 12, color: colors.textMuted },
});
