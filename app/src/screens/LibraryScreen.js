import React, { useCallback, useMemo, useState } from 'react';
import { FlatList, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { getMyLibrary } from '../api/libraryApi';
import BookCard from '../components/book/BookCard';
import FilterChips from '../components/common/FilterChips';
import { EmptyView, ErrorView, LoadingView } from '../components/common/StateViews';
import TabHeader from '../components/common/TabHeader';
import { ALL_FILTER, LIBRARY_FILTERS, READING_STATUS } from '../constants/library';
import { ROUTES } from '../constants/routes';
import { useAuth } from '../context/AuthContext';
import useAsyncData from '../hooks/useAsyncData';
import useRefreshOnFocus from '../hooks/useRefreshOnFocus';
import { colors, fonts, radius, TAB_BAR_SPACE } from '../theme';

const fetchLibrary = async () => {
  const { data } = await getMyLibrary();
  return Array.isArray(data) ? data : [];
};

const countBy = (library, status) => library.filter((item) => item.status === status).length;

/** 서재 요약: 담은 책 / 읽는 중 / 완독 / 완독률 */
function LibraryStats({ library }) {
  const total = library.length;
  const done = countBy(library, 'DONE');
  const rate = total > 0 ? Math.round((done / total) * 100) : 0;
  const stats = [
    { label: '담은 책', value: total },
    { label: '읽는 중', value: countBy(library, 'READING') },
    { label: '완독', value: done },
  ];
  return (
    <View style={styles.stats}>
      <View style={styles.statRow}>
        {stats.map((stat) => (
          <View key={stat.label} style={styles.stat}>
            <Text style={styles.statValue}>{stat.value}</Text>
            <Text style={styles.statLabel}>{stat.label}</Text>
          </View>
        ))}
      </View>
      <View style={styles.rateRow}>
        <View style={styles.rateTrack}>
          <View style={[styles.rateFill, { width: `${rate}%` }]} />
        </View>
        <Text style={styles.rateText}>완독률 {rate}%</Text>
      </View>
    </View>
  );
}

export default function LibraryScreen({ navigation }) {
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const [filter, setFilter] = useState(ALL_FILTER);
  const { data, loading, error, refreshing, refresh, reload } = useAsyncData(
    fetchLibrary, [], { errorMessage: '서재를 불러오지 못했습니다.' },
  );
  const library = data ?? [];

  // 책을 읽고 돌아오면 독서 상태·마지막 페이지가 바뀌어 있으므로 다시 불러온다
  const silentReload = useCallback(() => reload({ silent: true }), [reload]);
  useRefreshOnFocus(silentReload);

  const visibleItems = useMemo(
    () => (filter === ALL_FILTER ? library : library.filter((item) => item.status === filter)),
    [library, filter],
  );

  const renderItem = useCallback(({ item }) => {
    const status = READING_STATUS[item.status] ?? READING_STATUS.SAVED;
    return (
      <BookCard
        title={item.title}
        coverImageUrl={item.coverImageUrl}
        genre={item.genre}
        badge={status}
        subtitle={item.author || '익명'}
        caption={item.lastReadPage > 0 ? `${item.lastReadPage + 1}쪽부터 이어 읽기` : null}
        onPress={() => navigation.navigate(ROUTES.READ, {
          bookId: item.bookId,
          initialPage: item.lastReadPage,
        })}
      />
    );
  }, [navigation]);

  const renderBody = () => {
    if (loading) return <LoadingView />;
    if (error) return <ErrorView message={error} onAction={() => reload()} />;
    return (
      <FlatList
        data={visibleItems}
        keyExtractor={(item) => String(item.id)}
        renderItem={renderItem}
        contentContainerStyle={[styles.list, { paddingBottom: insets.bottom + TAB_BAR_SPACE }]}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.primary} />}
        ListHeaderComponent={library.length > 0 ? <LibraryStats library={library} /> : null}
        ListEmptyComponent={(
          <EmptyView
            icon="book-open"
            title={library.length === 0 ? '아직 담은 책이 없어요' : '이 상태의 책이 없어요'}
            hint={library.length === 0 ? '책을 읽기 시작하면 여기에 모여요.' : undefined}
            actionLabel="책 둘러보기"
            onAction={library.length === 0 ? () => navigation.navigate(ROUTES.HOME) : undefined}
          />
        )}
      />
    );
  };

  return (
    <View style={styles.container}>
      <TabHeader
        eyebrow="MY LIBRARY"
        title={user?.nickname ? `${user.nickname}님의 서재` : '내 서재'}
        sub="담아 둔 책과 읽던 책을 한곳에서"
      />
      <FilterChips options={LIBRARY_FILTERS} selected={filter} onSelect={setFilter} />
      {renderBody()}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  list: { flexGrow: 1, paddingHorizontal: 20, paddingTop: 4, gap: 12 },
  stats: {
    backgroundColor: colors.card,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 18,
    gap: 16,
    marginBottom: 4,
  },
  statRow: { flexDirection: 'row' },
  stat: { flex: 1, gap: 2 },
  statValue: { fontSize: 26, lineHeight: 34, fontFamily: fonts.serif, fontWeight: '700', color: colors.text },
  statLabel: { fontSize: 12, color: colors.textMuted, fontWeight: '500' },
  rateRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  rateTrack: { flex: 1, height: 6, borderRadius: 3, backgroundColor: colors.backgroundSubtle, overflow: 'hidden' },
  rateFill: { height: 6, borderRadius: 3, backgroundColor: colors.primary },
  rateText: { fontSize: 12, fontWeight: '700', color: colors.textSecondary },
});
