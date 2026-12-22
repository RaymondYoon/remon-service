import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { getExploreBooks } from '../api/bookApi';
import { getUserProfile } from '../api/userApi';
import BookTile from '../components/book/BookTile';
import StackHeader from '../components/common/StackHeader';
import { EmptyView, ErrorView, LoadingView } from '../components/common/StateViews';
import { ROUTES } from '../constants/routes';
import useAsyncData from '../hooks/useAsyncData';
import { colors, fonts, radius } from '../theme';

// 작가별 책 목록 API 가 없어 공개 책 전체에서 걸러낸다
async function fetchProfile(userId) {
  const [profileRes, booksRes] = await Promise.all([getUserProfile(userId), getExploreBooks()]);
  const publicBooks = Array.isArray(booksRes.data) ? booksRes.data : [];
  return {
    profile: profileRes.data,
    books: publicBooks.filter((book) => book.publishedBy === Number(userId)),
  };
}

function ProfileSummary({ profile, bookCount }) {
  const stats = [
    { label: '공개 책', value: bookCount },
    { label: '팔로워', value: profile.followerCount ?? 0 },
    { label: '팔로잉', value: profile.followingCount ?? 0 },
  ];
  return (
    <View style={styles.profile}>
      <View style={styles.avatar}>
        <Text style={styles.avatarText}>{(profile.nickname || '?').charAt(0).toUpperCase()}</Text>
      </View>
      <Text style={styles.eyebrow}>AUTHOR</Text>
      <Text style={styles.nickname}>{profile.nickname}</Text>
      <View style={styles.statRow}>
        {stats.map((stat) => (
          <View key={stat.label} style={styles.stat}>
            <Text style={styles.statValue}>{stat.value}</Text>
            <Text style={styles.statLabel}>{stat.label}</Text>
          </View>
        ))}
      </View>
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
      <ScrollView
        contentContainerStyle={[styles.scroll, { paddingBottom: insets.bottom + 32 }]}
        showsVerticalScrollIndicator={false}
      >
        <ProfileSummary profile={profile} bookCount={books.length} />
        <Text style={styles.sectionTitle}>{profile.nickname}님의 책</Text>
        {books.length === 0 ? (
          <EmptyView icon="book" title="아직 공개된 책이 없어요" style={styles.empty} />
        ) : (
          <View style={styles.grid}>
            {books.map((book) => (
              <View key={book.id} style={styles.cell}>
                <BookTile
                  book={book}
                  onPress={() => navigation.navigate(ROUTES.BOOK_DETAIL, { bookId: book.id })}
                />
              </View>
            ))}
          </View>
        )}
      </ScrollView>
    );
  };

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <StackHeader title="" onBack={() => navigation.goBack()} />
      {renderBody()}
    </View>
  );
}

const GRID_GAP = 16;

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  scroll: { paddingHorizontal: 20, paddingTop: 8, gap: 18 },
  profile: {
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.card,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 22,
  },
  avatar: {
    width: 76,
    height: 76,
    borderRadius: 38,
    backgroundColor: colors.text,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 6,
  },
  avatarText: { fontSize: 30, fontFamily: fonts.serif, fontWeight: '700', color: colors.textInverse },
  eyebrow: { fontSize: 11, fontWeight: '700', letterSpacing: 1.6, color: colors.primary },
  nickname: { fontSize: 24, lineHeight: 34, fontFamily: fonts.serif, fontWeight: '700', color: colors.text },
  statRow: { flexDirection: 'row', alignSelf: 'stretch', marginTop: 12, paddingTop: 16, borderTopWidth: 1, borderTopColor: colors.border },
  stat: { flex: 1, alignItems: 'center', gap: 2 },
  statValue: { fontSize: 20, lineHeight: 28, fontFamily: fonts.serif, fontWeight: '700', color: colors.text },
  statLabel: { fontSize: 12, color: colors.textMuted },
  sectionTitle: { fontSize: 20, lineHeight: 28, fontFamily: fonts.serif, fontWeight: '700', color: colors.text },
  empty: { paddingTop: 24 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', columnGap: GRID_GAP, rowGap: 24 },
  cell: { width: '47.5%' },
});
