import React, { useCallback, useMemo, useState } from 'react';
import { Pressable, ScrollView, Share, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import { getBookById, getSequels } from '../api/bookApi';
import { useAuth } from '../context/AuthContext';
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
  const { user } = useAuth();
  const [addingToLibrary, setAddingToLibrary] = useState(false);

  const { data: book, loading, error } = useAsyncData(
    () => getBookById(bookId).then((res) => res.data),
    [bookId],
    { errorMessage: '책 정보를 불러오지 못했습니다.' },
  );
  // 리뷰를 못 불러와도 책 상세는 보여준다
  const { data: reviews, reload: reloadReviews } = useAsyncData(() => fetchReviews(bookId), [bookId]);

  // 이어 쓴 다음 편 — 못 불러와도 책 상세는 보여준다
  const { data: sequels } = useAsyncData(
    () => getSequels(bookId).then((res) => (Array.isArray(res.data) ? res.data : [])),
    [bookId],
  );
  const isMine = !!user?.id && book?.publishedBy === user.id;
  const canContinue = !!book?.content && book?.status === 'DONE';

  const preview = useMemo(
    () => splitParagraphs(cleanContent(book?.content)).slice(0, PREVIEW_PARAGRAPHS),
    [book?.content],
  );

  const handleRead = () => navigation.navigate(ROUTES.READ, { bookId });

  const handleContinue = () =>
    navigation.navigate(ROUTES.MAIN, { screen: ROUTES.GENERATE, params: { sequelOf: book.id } });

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

        {!!book.parentBookId && (
          <Pressable
            style={styles.parentLink}
            onPress={() => navigation.push(ROUTES.BOOK_DETAIL, { bookId: book.parentBookId })}
            hitSlop={{ top: 8, bottom: 8 }}
          >
            <Feather name="corner-down-right" size={13} color={colors.primary} />
            <Text style={styles.parentLinkText} numberOfLines={1}>
              「{book.parentTitle || '앞 이야기'}」에서 이어지는 이야기
            </Text>
          </Pressable>
        )}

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

        {canContinue && (
          <View style={styles.sequels}>
            <Text style={styles.sequelsTitle}>이어지는 이야기</Text>
            <Text style={styles.sequelsSub}>
              {sequels?.length
                ? '이 이야기의 뒤를 누군가 이어 썼어요. 다른 전개가 떠오르면 직접 써 보세요.'
                : '결말 뒤가 궁금한가요? 작가가 아니어도 누구나 다음 이야기를 쓸 수 있어요.'}
            </Text>
            {(sequels ?? []).map((sequel) => (
              <Pressable
                key={sequel.id}
                style={styles.sequelItem}
                onPress={() => navigation.push(ROUTES.BOOK_DETAIL, { bookId: sequel.id })}
              >
                <View style={styles.sequelInfo}>
                  <Text style={styles.sequelItemTitle} numberOfLines={1}>{sequel.title}</Text>
                  <Text style={styles.sequelItemAuthor} numberOfLines={1}>{getAuthorName(sequel)}</Text>
                </View>
                <Feather name="arrow-right" size={16} color={colors.textMuted} />
              </Pressable>
            ))}
            <Button title="다음 이야기 쓰기" icon="edit-3" variant="dark" onPress={handleContinue} />
          </View>
        )}

        <ReviewList reviews={reviews ?? []} />
        {isMine
          ? <Text style={styles.reviewNote}>내가 만든 책에는 리뷰를 남길 수 없어요.</Text>
          : <ReviewForm onSubmit={handleSubmitReview} />}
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
  parentLink: { flexDirection: 'row', alignItems: 'center', gap: 5, alignSelf: 'center', maxWidth: '100%' },
  parentLinkText: { fontSize: 13, color: colors.primary, flexShrink: 1 },
  sequels: {
    backgroundColor: colors.card,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 18,
    gap: 12,
  },
  sequelsTitle: { fontSize: 20, lineHeight: 28, fontFamily: fonts.serif, fontWeight: '700', color: colors.text },
  sequelsSub: { fontSize: 13, lineHeight: 20, color: colors.textMuted },
  sequelItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.background,
  },
  sequelInfo: { flex: 1, gap: 2 },
  sequelItemTitle: { fontSize: 15, fontFamily: fonts.serif, fontWeight: '700', color: colors.text },
  sequelItemAuthor: { fontSize: 12, color: colors.textMuted },
  reviewNote: { fontSize: 13, color: colors.textMuted, textAlign: 'center' },
});
