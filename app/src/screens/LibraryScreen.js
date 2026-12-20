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
import useAsyncData from '../hooks/useAsyncData';
import useRefreshOnFocus from '../hooks/useRefreshOnFocus';
import { colors } from '../theme';

const fetchLibrary = async () => {
  const { data } = await getMyLibrary();
  return Array.isArray(data) ? data : [];
};

export default function LibraryScreen({ navigation }) {
  const insets = useSafeAreaInsets();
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
        badge={status}
        subtitle={`✍️ ${item.author || '익명'}`}
        caption={item.lastReadPage > 0 ? `마지막 ${item.lastReadPage + 1}페이지` : null}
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
        contentContainerStyle={[styles.list, { paddingBottom: insets.bottom + 16 }]}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.primary} />}
        ListEmptyComponent={(
          <EmptyView emoji="📭" title="서재가 비어있어요" hint="책을 읽으면 자동으로 추가됩니다" />
        )}
      />
    );
  };

  return (
    <View style={styles.container}>
      <TabHeader
        emoji="📚"
        title="내 서재"
        right={<Text style={styles.count}>{library.length}권</Text>}
      />
      <FilterChips
        options={LIBRARY_FILTERS}
        selected={filter}
        onSelect={setFilter}
        style={styles.filters}
      />
      {renderBody()}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  count: { fontSize: 13, color: colors.textMuted, fontWeight: '600' },
  filters: { borderBottomWidth: 1, borderBottomColor: colors.border },
  list: { flexGrow: 1, padding: 16, gap: 12 },
});
