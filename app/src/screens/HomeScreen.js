import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator, FlatList, RefreshControl, StyleSheet, Text, TextInput, TouchableOpacity, View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import BookCard from '../components/book/BookCard';
import FilterChips from '../components/common/FilterChips';
import { EmptyView, ErrorView, LoadingView } from '../components/common/StateViews';
import TabHeader from '../components/common/TabHeader';
import { GENRES, toOptions } from '../constants/generateOptions';
import { ROUTES } from '../constants/routes';
import useDebouncedValue from '../hooks/useDebouncedValue';
import useInfiniteBooks from '../hooks/useInfiniteBooks';
import { colors, shadow } from '../theme';
import { formatRating, getAuthorName } from '../utils/book';

const ALL_GENRES = 'ALL';
const GENRE_FILTERS = [{ value: ALL_GENRES, label: '전체' }, ...toOptions(GENRES)];
const SEARCH_DEBOUNCE_MS = 300;
// 장르 필터는 받아온 목록에서 걸러내므로, 화면을 채울 만큼 모일 때까지 다음 페이지를 이어서 받는다
const MIN_VISIBLE_BOOKS = 8;

export default function HomeScreen({ navigation }) {
  const insets = useSafeAreaInsets();
  const [query, setQuery] = useState('');
  const [genre, setGenre] = useState(ALL_GENRES);
  const keyword = useDebouncedValue(query.trim(), SEARCH_DEBOUNCE_MS);

  const {
    books, hasMore, error, loading, refreshing, loadingMore, refresh, loadMore, retryMore,
  } = useInfiniteBooks(keyword);

  const visibleBooks = useMemo(
    () => (genre === ALL_GENRES ? books : books.filter((book) => book.genre === genre)),
    [books, genre],
  );

  useEffect(() => {
    if (!loading && !loadingMore && visibleBooks.length < MIN_VISIBLE_BOOKS) loadMore();
  }, [loading, loadingMore, visibleBooks.length, loadMore]);

  const renderItem = useCallback(({ item }) => {
    const rating = formatRating(item.averageRating);
    return (
      <BookCard
        title={item.title}
        coverImageUrl={item.coverImageUrl}
        badge={{ label: item.genre ?? '일상' }}
        subtitle={`✍️ ${getAuthorName(item)}`}
        onSubtitlePress={item.publishedBy
          ? () => navigation.navigate(ROUTES.USER_PROFILE, { userId: item.publishedBy })
          : undefined}
        caption={rating ? `⭐ ${rating}` : null}
        onPress={() => navigation.navigate(ROUTES.BOOK_DETAIL, { bookId: item.id })}
      />
    );
  }, [navigation]);

  const renderFooter = () => {
    if (loadingMore) return <ActivityIndicator color={colors.primary} style={styles.footer} />;
    if (error && books.length > 0) {
      return (
        <TouchableOpacity style={styles.footer} onPress={retryMore}>
          <Text style={styles.footerError}>더 불러오지 못했습니다. 눌러서 다시 시도</Text>
        </TouchableOpacity>
      );
    }
    return null;
  };

  const renderList = () => {
    if (loading && books.length === 0) return <LoadingView />;
    if (error && books.length === 0) return <ErrorView message={error} onAction={refresh} />;
    return (
      <FlatList
        data={visibleBooks}
        keyExtractor={(book) => String(book.id)}
        renderItem={renderItem}
        contentContainerStyle={[styles.list, { paddingBottom: insets.bottom + 16 }]}
        keyboardShouldPersistTaps="handled"
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.primary} />}
        onEndReached={loadMore}
        onEndReachedThreshold={0.3}
        ListEmptyComponent={hasMore && !error ? null : <EmptyView emoji="📭" title="책이 없습니다." />}
        ListFooterComponent={renderFooter()}
      />
    );
  };

  return (
    <View style={styles.container}>
      <TabHeader emoji="🍋" title="Remon" />

      <View style={styles.searchRow}>
        <View style={styles.searchBox}>
          <Text style={styles.searchIcon}>🔍</Text>
          <TextInput
            style={styles.searchInput}
            placeholder="책 제목, 작가 검색"
            placeholderTextColor={colors.textMuted}
            value={query}
            onChangeText={setQuery}
            returnKeyType="search"
            autoCorrect={false}
          />
        </View>
      </View>

      <FilterChips options={GENRE_FILTERS} selected={genre} onSelect={setGenre} />

      {renderList()}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  searchRow: { paddingHorizontal: 16, paddingTop: 12 },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.card,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 12,
    gap: 6,
    ...shadow(1),
  },
  searchIcon: { fontSize: 16 },
  searchInput: { flex: 1, paddingVertical: 11, fontSize: 14, color: colors.text },
  list: { flexGrow: 1, paddingHorizontal: 16, paddingTop: 6, gap: 14 },
  footer: { margin: 16, alignItems: 'center' },
  footerError: { fontSize: 13, color: colors.danger },
});
