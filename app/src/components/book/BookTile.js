import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { colors, fonts, radius, shadow } from '../../theme';
import { formatCount, formatRating } from '../../utils/book';
import PressableScale from '../common/PressableScale';
import BookCover from './BookCover';

/**
 * 2열 그리드용 책 타일 (홈 / 작가 프로필): 2:3 표지 + 장르 배지 + 명조 제목 + 작가 + 평점·조회수.
 * author 를 넘기지 않으면 작가 줄을 숨긴다.
 */
function BookTile({ book, author, onPress, onAuthorPress }) {
  const rating = formatRating(book.averageRating);
  return (
    <PressableScale style={styles.tile} onPress={onPress} scaleTo={0.97}>
      <View style={styles.coverWrap}>
        <BookCover uri={book.coverImageUrl} title={book.title} genre={book.genre} style={styles.cover} />
        {!!book.genre && !!book.coverImageUrl && (
          <View style={styles.genre}>
            <Text style={styles.genreText}>{book.genre}</Text>
          </View>
        )}
      </View>
      <Text style={styles.title} numberOfLines={2}>{book.title || '제목 없음'}</Text>
      {!!author && (
        <Pressable onPress={onAuthorPress} disabled={!onAuthorPress} hitSlop={{ top: 4, bottom: 4 }}>
          <Text style={styles.author} numberOfLines={1}>{author}</Text>
        </Pressable>
      )}
      <View style={styles.meta}>
        <Feather name="star" size={11} color={rating ? colors.rating : colors.tabInactive} />
        <Text style={styles.metaText}>{rating ?? '-'}</Text>
        <Feather name="eye" size={11} color={colors.tabInactive} style={styles.metaGap} />
        <Text style={styles.metaText}>{formatCount(book.viewCount)}</Text>
      </View>
    </PressableScale>
  );
}

export default React.memo(BookTile);

const styles = StyleSheet.create({
  tile: { gap: 4 },
  coverWrap: { borderRadius: radius.md, marginBottom: 6, backgroundColor: colors.card, ...shadow(2) },
  cover: { width: '100%', aspectRatio: 2 / 3 },
  genre: {
    position: 'absolute',
    top: 8,
    left: 8,
    backgroundColor: colors.scrim,
    borderRadius: radius.pill,
    paddingHorizontal: 9,
    paddingVertical: 3,
  },
  genreText: { fontSize: 10, fontWeight: '700', color: colors.white },
  title: { fontSize: 15, lineHeight: 21, fontFamily: fonts.serif, fontWeight: '700', color: colors.text },
  author: { fontSize: 12, color: colors.textMuted },
  meta: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 1 },
  metaGap: { marginLeft: 8 },
  metaText: { fontSize: 11, color: colors.textMuted, fontWeight: '500' },
});
