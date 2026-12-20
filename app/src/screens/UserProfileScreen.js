import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { getExploreBooks } from '../api/bookApi';
import { getUserProfile } from '../api/userApi';
import BookCard from '../components/book/BookCard';
import StackHeader from '../components/common/StackHeader';
import { ErrorView, LoadingView } from '../components/common/StateViews';
import { ROUTES } from '../constants/routes';
import useAsyncData from '../hooks/useAsyncData';
import { colors } from '../theme';
import { formatRating } from '../utils/book';

// 작가별 책 목록 API 가 없어 공개 책 전체에서 걸러낸다
async function fetchProfile(userId) {
  const [profileRes, booksRes] = await Promise.all([getUserProfile(userId), getExploreBooks()]);
  const publicBooks = Array.isArray(booksRes.data) ? booksRes.data : [];
  return {
    profile: profileRes.data,
    books: publicBooks.filter((book) => book.publishedBy === Number(userId)),
  };
}

function ProfileSummary({ profile }) {
  return (
    <View style={styles.profile}>
      <View style={styles.avatar}>
        <Text style={styles.avatarText}>{(profile.nickname || '?').charAt(0).toUpperCase()}</Text>
      </View>
      <Text style={styles.nickname}>{profile.nickname}</Text>
      <Text style={styles.stat}>
        <Text style={styles.statNum}>{profile.followerCount ?? 0}</Text> 팔로워
        {' · '}
        <Text style={styles.statNum}>{profile.followingCount ?? 0}</Text> 팔로잉
      </Text>
    </View>
  );
}

export default function UserProfileScreen({ route, navigation }) {
  const { userId } = route.params ?? {};
  const insets = useSafeAreaInsets();
  const { data, loading, error, reload } = useAsyncData(
    () => fetchProfile(userId), [userId], { errorMessage: '프로필을 불러오지 못했습니다.' },
  );

  const renderBody = () => {
    if (loading) return <LoadingView />;
    if (error || !data) {
      return <ErrorView message={error ?? '프로필을 찾을 수 없습니다.'} onAction={() => reload()} />;
    }
    const { profile, books } = data;
    return (
      <ScrollView contentContainerStyle={[styles.scroll, { paddingBottom: insets.bottom + 24 }]}>
        <ProfileSummary profile={profile} />
        <Text style={styles.sectionTitle}>공개 책 ({books.length})</Text>
        {books.length === 0 ? (
          <Text style={styles.empty}>아직 공개된 책이 없습니다.</Text>
        ) : (
          <View style={styles.bookList}>
            {books.map((book) => {
              const rating = formatRating(book.averageRating);
              return (
                <BookCard
                  key={book.id}
                  title={book.title}
                  coverImageUrl={book.coverImageUrl}
                  badge={book.genre ? { label: book.genre } : null}
                  caption={rating ? `⭐ ${rating}` : null}
                  onPress={() => navigation.navigate(ROUTES.BOOK_DETAIL, { bookId: book.id })}
                />
              );
            })}
          </View>
        )}
      </ScrollView>
    );
  };

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <StackHeader title="작가 프로필" onBack={() => navigation.goBack()} />
      {renderBody()}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  scroll: { padding: 20, gap: 16 },
  profile: { alignItems: 'center', gap: 10, paddingVertical: 16 },
  avatar: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { fontSize: 30, fontWeight: '700', color: colors.white },
  nickname: { fontSize: 20, fontWeight: '800', color: colors.text },
  stat: { fontSize: 14, color: colors.textMuted },
  statNum: { fontWeight: '700', color: colors.text },
  sectionTitle: { fontSize: 16, fontWeight: '800', color: colors.text },
  empty: { textAlign: 'center', color: colors.textMuted, fontSize: 14, paddingVertical: 24 },
  bookList: { gap: 12 },
});
