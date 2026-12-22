import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { colors, fonts, radius, shadow } from '../../theme';
import PressableScale from '../common/PressableScale';
import BookCover from './BookCover';

const COVER_WIDTH = 78;
const COVER_HEIGHT = 117;

/**
 * 가로형 책 카드 (서재용).
 *
 * @param badge       { label, color? }  — 독서 상태 등
 * @param subtitle    제목 아래 한 줄 (작가 등), onSubtitlePress 가 있으면 눌러서 이동
 * @param caption     맨 아래 보조 정보 (마지막 페이지 등)
 */
function BookCard({ title, coverImageUrl, genre, badge, subtitle, onSubtitlePress, caption, onPress }) {
  const badgeColor = badge?.color ?? colors.primary;
  return (
    <PressableScale style={styles.card} onPress={onPress} scaleTo={0.98}>
      <BookCover uri={coverImageUrl} title={title} genre={genre} width={COVER_WIDTH} height={COVER_HEIGHT} />
      <View style={styles.body}>
        {!!badge?.label && (
          <View style={styles.badge}>
            <View style={[styles.badgeDot, { backgroundColor: badgeColor }]} />
            <Text style={styles.badgeText}>{badge.label}</Text>
          </View>
        )}
        <Text style={styles.title} numberOfLines={2}>{title || '제목 없음'}</Text>
        {!!subtitle && (
          <Pressable
            onPress={onSubtitlePress}
            disabled={!onSubtitlePress}
            hitSlop={{ top: 6, bottom: 6, left: 4, right: 4 }}
          >
            <Text style={styles.subtitle} numberOfLines={1}>{subtitle}</Text>
          </Pressable>
        )}
        {!!caption && <Text style={styles.caption}>{caption}</Text>}
      </View>
      <Feather name="chevron-right" size={18} color={colors.tabInactive} />
    </PressableScale>
  );
}

export default React.memo(BookCard);

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.card,
    borderRadius: radius.xl,
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    gap: 14,
    borderWidth: 1,
    borderColor: colors.border,
    ...shadow(1),
  },
  body: { flex: 1, justifyContent: 'center', gap: 5 },
  badge: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  badgeDot: { width: 6, height: 6, borderRadius: 3 },
  badgeText: { fontSize: 11, fontWeight: '700', color: colors.textSecondary, letterSpacing: 0.2 },
  title: { fontSize: 16, lineHeight: 23, fontFamily: fonts.serif, fontWeight: '700', color: colors.text },
  subtitle: { fontSize: 12, color: colors.textMuted },
  caption: { fontSize: 12, color: colors.primary, fontWeight: '600' },
});
