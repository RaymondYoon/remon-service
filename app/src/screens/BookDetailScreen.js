import React, { useCallback, useMemo, useState } from 'react';
import { Pressable, ScrollView, Share, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import { getBookById } from '../api/bookApi';
import { getErrorMessage } from '../api/errors';
import { addToLibrary } from '../api/libraryApi';
import { addReview, getReviews } from '../api/reviewApi';
import BookCover from '../components/book/BookCover';
import ReviewForm from '../components/book/ReviewForm';
import ReviewList from '../components/book/ReviewList';
import Button from '../components/common/Button';
import IconButton from '../components/common/IconButton';
import StackHeader from '../components/common/StackHeader';
import { ErrorView, LoadingView } from '../components/common/StateViews';
import Toast from '../components/common/Toast';
import { WEB_BASE_URL } from '../constants/config';
import { TONES } from '../constants/generateOptions';
import { ROUTES } from '../constants/routes';
import useAsyncData from '../hooks/useAsyncData';
import useToast from '../hooks/useToast';
import { colors, fonts, radius, shadow } from '../theme';
import { formatCount, formatRating, getAuthorName, readingMinutes } from '../utils/book';
import { cleanContent, splitParagraphs } from '../utils/paginate';

const PREVIEW_PARAGRAPHS = 2;
const COVER_WIDTH = 168;

const fetchReviews = async (bookId) => {
  const { data } = await getReviews(bookId);
  return Array.isArray(data) ? data : [];
};

/** "CYNICAL, HUMOROUS" → ["냉소적인", "유쾌한"] */
const toneLabels = (tone) =>
  (tone ?? '').split(',').map((value) => value.trim()).filter(Boolean)
    .map((value) => TONES.find((t) => t.value === value)?.label ?? value);

function Tag({ label, primary = false }) {
  return (
    <View style={[styles.tag, primary && styles.tagPrimary]}>
      <Text style={[styles.tagText, primary && styles.tagTextPrimary]}>{label}</Text>
    </View>
  );
}

function Stat({ icon, value, label }) {
  return (
    <View style={styles.stat}>
      <View style={styles.statLabelRow}>
        <Feather name={icon} size={12} color={colors.textMuted} />
        <Text style={styles.statLabel}>{label}</Text>
      </View>
      <Text style={styles.statValue}>{value}</Text>
    </View>
  );
}

export default function BookDetailScreen({ route, navigation }) {
  const { bookId } = route.params ?? {};
  const insets = useSafeAreaInsets();
  const { message: toast, showToast } = useToast();
  const [addingToLibrary, setAddingToLibrary] = useState(false);

  const { data: book, loading, error } = useAsyncData(
    () => getBookById(bookId).then((res) => res.data),
    [bookId],
    { errorMessage: '책 정보를 불러오지 못했습니다.' },
  );
  // 리뷰를 못 불러와도 책 상세는 보여준다
  const { data: reviews, reload: reloadReviews } = useAsyncData(() => fetchReviews(bookId), [bookId]);

  const preview = useMemo(
    () => splitParagraphs(cleanContent(book?.content)).slice(0, PREVIEW_PARAGRAPHS),
    [book?.content],
  );

  const handleRead = () => navigation.navigate(ROUTES.READ, { bookId });

  const handleShare = () => {
    Share.share({
      message: `"${book.title}" - Remon에서 AI가 생성한 단편소설\n${WEB_BASE_URL}/book/${book.id}`,
    }).catch(() => {});
  };

  const handleAddToLibrary = async () => {
    setAddingToLibrary(true);
    try {
      await addToLibrary(bookId);
      showToast('서재에 담았어요');
    } catch (e) {
      showToast(getErrorMessage(e, '서재에 추가하지 못했습니다.'));
    } finally {
      setAddingToLibrary(false);
    }
  };

  const handleSubmitReview = useCallback(async ({ rating, content }) => {
    try {
      await addReview(bookId, rating, content);
      await reloadReviews({ silent: true });
      showToast('리뷰가 등록되었어요');
      return true;
    } catch (e) {
      showToast(getErrorMessage(e, '리뷰 등록에 실패했습니다.'));
      return false;
    }
  }, [bookId, reloadReviews, showToast]);

  const renderBody = () => {
    if (loading) return <LoadingView />;
    if (error || !book) {
      return (
        <ErrorView
          message={error ?? '책을 찾을 수 없습니다.'}
          actionLabel="돌아가기"
          onAction={() => navigation.goBack()}
        />
      );
    }
    const rating = formatRating(book.averageRating);
    const minutes = readingMinutes(book.content);
    return (
      <ScrollView
        contentContainerStyle={[styles.scroll, { paddingBottom: insets.bottom + 32 }]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.coverWrap}>
          <BookCover
            uri={book.coverImageUrl}
            title={book.title}
            genre={book.genre}
            width={COVER_WIDTH}
            height={COVER_WIDTH * 1.5}
          />
        </View>

        <View style={styles.tagRow}>
          {!!book.genre && <Tag label={book.genre} primary />}
          {toneLabels(book.tone).map((label) => <Tag key={label} label={label} />)}
        </View>

        <Text style={styles.title}>{book.title}</Text>
        <Pressable
          disabled={!book.publishedBy}
          onPress={() => navigation.navigate(ROUTES.USER_PROFILE, { userId: book.publishedBy })}
          hitSlop={{ top: 6, bottom: 6 }}
        >
          <Text style={styles.author}>{getAuthorName(book)}</Text>
        </Pressable>

        <View style={styles.stats}>
          <Stat icon="star" label="평점" value={rating ?? '-'} />
          <View style={styles.statDivider} />
          <Stat icon="clock" label="읽는 시간" value={minutes ? `${minutes}분` : '-'} />
          <View style={styles.statDivider} />
          <Stat icon="eye" label="조회수" value={formatCount(book.viewCount)} />
        </View>

        <View style={styles.actions}>
          <Button title="본문 읽기" icon="book-open" onPress={handleRead} style={styles.flex} />
          <Button
            title="서재에 담기"
            icon="bookmark"
            variant="soft"
            onPress={handleAddToLibrary}
            loading={addingToLibrary}
            style={styles.flex}
          />
          <IconButton icon="share-2" label="공유" size={48} outline onPress={handleShare} />
        </View>

        {preview.length > 0 && (
          <View style={styles.preview}>
            <Text style={styles.previewLabel}>첫 장 미리보기</Text>
            {preview.map((paragraph, index) => (
              // 미리보기 문단은 순서가 바뀌지 않는다
              <Text key={index} style={styles.previewText} numberOfLines={index === preview.length - 1 ? 5 : undefined}>
                {paragraph}
              </Text>
            ))}
            <Pressable style={styles.previewMore} onPress={handleRead} hitSlop={{ top: 8, bottom: 8 }}>
              <Text style={styles.previewMoreText}>이어서 읽기</Text>
              <Feather name="arrow-right" size={14} color={colors.primary} />
            </Pressable>
          </View>
        )}

        <ReviewList reviews={reviews ?? []} />
        <ReviewForm onSubmit={handleSubmitReview} />
      </ScrollView>
    );
  };

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <StackHeader title="" onBack={() => navigation.goBack()} />
      {renderBody()}
      <Toast message={toast} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  flex: { flex: 1 },
  scroll: { paddingHorizontal: 20, paddingTop: 8, gap: 14 },
  coverWrap: {
    alignSelf: 'center',
    borderRadius: radius.md,
    backgroundColor: colors.card,
    marginBottom: 10,
    ...shadow(4),
  },
  tagRow: { flexDirection: 'row', justifyContent: 'center', flexWrap: 'wrap', gap: 6 },
  tag: {
    borderRadius: radius.pill,
    paddingHorizontal: 11,
    paddingVertical: 4,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.card,
  },
  tagPrimary: { backgroundColor: colors.primarySoft, borderColor: colors.primarySoftBorder },
  tagText: { fontSize: 11, fontWeight: '600', color: colors.textSecondary },
  tagTextPrimary: { color: colors.primary, fontWeight: '700' },
  title: {
    fontSize: 26,
    lineHeight: 36,
    fontFamily: fonts.serif,
    fontWeight: '700',
    color: colors.text,
    textAlign: 'center',
  },
  author: { fontSize: 14, color: colors.textMuted, textAlign: 'center', marginTop: -6 },
  stats: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.card,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.border,
    paddingVertical: 16,
    marginTop: 4,
  },
  stat: { flex: 1, alignItems: 'center', gap: 4 },
  statLabelRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  statLabel: { fontSize: 11, color: colors.textMuted, fontWeight: '500' },
  statValue: { fontSize: 20, lineHeight: 28, fontFamily: fonts.serif, fontWeight: '700', color: colors.text },
  statDivider: { width: 1, height: 30, backgroundColor: colors.border },
  actions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  preview: {
    backgroundColor: colors.paper,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 20,
    gap: 12,
    marginBottom: 6,
  },
  previewLabel: { fontSize: 11, fontWeight: '700', letterSpacing: 1.2, color: colors.primary },
  previewText: { fontSize: 15, lineHeight: 27, fontFamily: fonts.serif, color: colors.text },
  previewMore: { flexDirection: 'row', alignItems: 'center', gap: 5, alignSelf: 'flex-start', marginTop: 2 },
  previewMoreText: { fontSize: 13, fontWeight: '700', color: colors.primary },
});
