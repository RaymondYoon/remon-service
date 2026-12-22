import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator, FlatList, RefreshControl, StyleSheet, Text, TextInput, TouchableOpacity, View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import BookTile from '../components/book/BookTile';
import Button from '../components/common/Button';
import FilterChips from '../components/common/FilterChips';
import IconButton from '../components/common/IconButton';
import LemonBadge from '../components/common/LemonBadge';
import { EmptyView, ErrorView, LoadingView } from '../components/common/StateViews';
import TabHeader from '../components/common/TabHeader';
import { GENRES, toOptions } from '../constants/generateOptions';
import { ROUTES } from '../constants/routes';
import useDebouncedValue from '../hooks/useDebouncedValue';
import useInfiniteBooks from '../hooks/useInfiniteBooks';
import useLemon from '../hooks/useLemon';
import { colors, fonts, radius, TAB_BAR_SPACE } from '../theme';
import { getAuthorName } from '../utils/book';

const ALL_GENRES = 'ALL';
const GENRE_FILTERS = [{ value: ALL_GENRES, label: '전체' }, ...toOptions(GENRES)];
const SEARCH_DEBOUNCE_MS = 300;
// 장르 필터는 받아온 목록에서 걸러내므로, 화면을 채울 만큼 모일 때까지 다음 페이지를 이어서 받는다
const MIN_VISIBLE_BOOKS = 8;

/** 목록 맨 위 소개 카드 */
function Hero({ onCreate }) {
  return (
    <View style={styles.hero}>
      <Text style={styles.heroEyebrow}>AI SHORT STORY</Text>
      <Text style={styles.heroTitle}>키워드 네 개면{'\n'}한 편의 소설이 됩니다</Text>
      <Text style={styles.heroSub}>장르와 분위기를 고르면 AI가 단편 소설과 표지를 만들어요.</Text>
      <Button title="책 만들기" icon="edit-3" size="sm" onPress={onCreate} style={styles.heroBtn} />
    </View>
  );
}

export default function HomeScreen({ navigation }) {
  const insets = useSafeAreaInsets();
  const [query, setQuery] = useState('');
  const [genre, setGenre] = useState(ALL_GENRES);
  const keyword = useDebouncedValue(query.trim(), SEARCH_DEBOUNCE_MS);
  const { lemon } = useLemon();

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

  const renderItem = useCallback(({ item }) => (
    <View style={styles.cell}>
      <BookTile
        book={item}
        author={getAuthorName(item)}
        onAuthorPress={item.publishedBy
          ? () => navigation.navigate(ROUTES.USER_PROFILE, { userId: item.publishedBy })
          : undefined}
        onPress={() => navigation.navigate(ROUTES.BOOK_DETAIL, { bookId: item.id })}
      />
    </View>
  ), [navigation]);

  const goCreate = useCallback(() => navigation.navigate(ROUTES.GENERATE), [navigation]);

  const renderHeader = () => (
    <View style={styles.listHeader}>
      {!keyword && genre === ALL_GENRES && <Hero onCreate={goCreate} />}
      <Text style={styles.sectionTitle}>
        {keyword ? `'${keyword}' 검색 결과` : genre === ALL_GENRES ? '새로 나온 이야기' : `${genre} 이야기`}
      </Text>
    </View>
  );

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
        numColumns={2}
        columnWrapperStyle={styles.row}
        contentContainerStyle={[styles.list, { paddingBottom: insets.bottom + TAB_BAR_SPACE }]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.primary} />}
        onEndReached={loadMore}
        onEndReachedThreshold={0.3}
        ListHeaderComponent={renderHeader()}
        ListEmptyComponent={hasMore && !error
          ? null
          : <EmptyView icon="book" title="아직 책이 없어요" hint="다른 검색어나 장르로 찾아보세요." />}
        ListFooterComponent={renderFooter()}
      />
    );
  };

  return (
    <View style={styles.container}>
      <TabHeader eyebrow="REMON" title="오늘의 서가" right={<LemonBadge lemon={lemon} />} />

      <View style={styles.searchRow}>
        <View style={styles.searchBox}>
          <Feather name="search" size={17} color={colors.textMuted} />
          <TextInput
            style={styles.searchInput}
            placeholder="책 제목, 작가 검색"
            placeholderTextColor={colors.tabInactive}
            value={query}
            onChangeText={setQuery}
            returnKeyType="search"
            autoCorrect={false}
          />
          {!!query && <IconButton icon="x" size={28} label="검색어 지우기" onPress={() => setQuery('')} />}
        </View>
      </View>

      <FilterChips options={GENRE_FILTERS} selected={genre} onSelect={setGenre} />

      {renderList()}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  searchRow: { paddingHorizontal: 20 },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 48,
    backgroundColor: colors.card,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
    paddingLeft: 16,
    paddingRight: 10,
    gap: 8,
  },
  searchInput: { flex: 1, height: 46, fontSize: 14, color: colors.text },
  list: { flexGrow: 1, paddingHorizontal: 20, paddingTop: 4 },
  row: { gap: 16, marginBottom: 24 },
  cell: { flex: 1, maxWidth: '50%' },
  listHeader: { gap: 20, marginBottom: 14 },
  hero: {
    backgroundColor: colors.card,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 20,
    gap: 8,
  },
  heroEyebrow: { fontSize: 11, fontWeight: '700', letterSpacing: 1.6, color: colors.primary },
  heroTitle: { fontSize: 24, lineHeight: 34, fontFamily: fonts.serif, fontWeight: '700', color: colors.text },
  heroSub: { fontSize: 13, lineHeight: 20, color: colors.textMuted },
  heroBtn: { alignSelf: 'flex-start', marginTop: 6 },
  sectionTitle: { fontSize: 20, lineHeight: 28, fontFamily: fonts.serif, fontWeight: '700', color: colors.text },
  footer: { margin: 16, alignItems: 'center' },
  footerError: { fontSize: 13, color: colors.danger },
});
