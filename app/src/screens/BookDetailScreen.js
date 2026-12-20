import React, { useCallback, useState } from 'react';
import { ScrollView, Share, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { getBookById } from '../api/bookApi';
import { getErrorMessage } from '../api/errors';
import { addToLibrary } from '../api/libraryApi';
import { addReview, getReviews } from '../api/reviewApi';
import BookCover from '../components/book/BookCover';
import ReviewForm from '../components/book/ReviewForm';
import ReviewList from '../components/book/ReviewList';
import { StarRating } from '../components/book/StarRating';
import Button from '../components/common/Button';
import StackHeader from '../components/common/StackHeader';
import { ErrorView, LoadingView } from '../components/common/StateViews';
import Toast from '../components/common/Toast';
import { WEB_BASE_URL } from '../constants/config';
import { ROUTES } from '../constants/routes';
import useAsyncData from '../hooks/useAsyncData';
import useToast from '../hooks/useToast';
import { colors, radius, shadow } from '../theme';
import { getAuthorName } from '../utils/book';

const fetchReviews = async (bookId) => {
  const { data } = await getReviews(bookId);
  return Array.isArray(data) ? data : [];
};

function Badge({ label, secondary = false }) {
  if (!label) return null;
  return (
    <View style={[styles.badge, secondary && styles.badgeSecondary]}>
      <Text style={[styles.badgeText, secondary && styles.badgeTextSecondary]}>{label}</Text>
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
      showToast('서재에 추가되었습니다 ✓');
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
      showToast('리뷰가 등록되었습니다 ✓');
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
    return (
      <ScrollView
        contentContainerStyle={[styles.scroll, { paddingBottom: insets.bottom + 24 }]}
        keyboardShouldPersistTaps="handled"
      >
        <BookCover uri={book.coverImageUrl} width={120} height={160} style={styles.cover} />

        <Text style={styles.title}>{book.title}</Text>
        <Text style={styles.author}>✍️ {getAuthorName(book)}</Text>

        <View style={styles.badgeRow}>
          <Badge label={book.genre} />
          <Badge label={book.tone} secondary />
        </View>

        <StarRating rating={book.averageRating} style={styles.rating} />

        <View style={styles.actions}>
          <Button title="📖 읽기 시작" onPress={handleRead} style={styles.flex} />
          <TouchableOpacity style={styles.shareBtn} onPress={handleShare} accessibilityLabel="공유">
            <Text style={styles.shareIcon}>🔗</Text>
          </TouchableOpacity>
          <Button
            title="📚 서재에 담기"
            variant="soft"
            onPress={handleAddToLibrary}
            loading={addingToLibrary}
            style={styles.flex}
          />
        </View>

        <ReviewList reviews={reviews ?? []} />
        <ReviewForm onSubmit={handleSubmitReview} />
      </ScrollView>
    );
  };

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <StackHeader title="책 상세" onBack={() => navigation.goBack()} />
      {renderBody()}
      <Toast message={toast} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  flex: { flex: 1 },
  scroll: { padding: 24, gap: 12 },
  cover: {
    alignSelf: 'center',
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.lemonBorder,
    marginBottom: 8,
    ...shadow(3),
  },
  title: { fontSize: 22, fontWeight: '800', color: colors.text, textAlign: 'center' },
  author: { fontSize: 14, color: colors.textMuted, textAlign: 'center' },
  badgeRow: { flexDirection: 'row', justifyContent: 'center', flexWrap: 'wrap', gap: 8 },
  badge: {
    backgroundColor: colors.primarySoft,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 4,
  },
  badgeSecondary: { backgroundColor: colors.secondarySoft },
  badgeText: { fontSize: 12, color: colors.primary, fontWeight: '700' },
  badgeTextSecondary: { color: colors.secondaryText },
  rating: { textAlign: 'center' },
  actions: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 8 },
  shareBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  shareIcon: { fontSize: 20 },
});
