import { useCallback, useEffect, useRef, useState } from 'react';
import { getBooksCursor } from '../api/bookApi';
import { getErrorMessage } from '../api/errors';
import useIsMounted from './useIsMounted';

const PAGE_SIZE = 20;

const appendUnique = (prev, next) => {
  const seen = new Set(prev.map((b) => b.id));
  return [...prev, ...next.filter((b) => !seen.has(b.id))];
};

/**
 * 최신순 책 목록 무한 스크롤 (id 커서 기반).
 * keyword 가 바뀌면 처음부터 다시 불러오고, 진행 중이던 이전 검색의 응답은 버린다.
 */
export default function useInfiniteBooks(keyword) {
  const [books, setBooks] = useState([]);
  const [hasMore, setHasMore] = useState(true);
  const [error, setError] = useState(null);
  // 'initial' | 'refresh' | 'more' | null
  const [loadingMode, setLoadingMode] = useState('initial');

  const cursor = useRef(null);
  const generation = useRef(0); // keyword/새로고침마다 증가 — 이전 세대 응답 무시
  const busy = useRef(false);
  const mounted = useIsMounted();

  const load = useCallback(async (mode) => {
    const reset = mode !== 'more';
    if (reset) generation.current += 1;
    else if (busy.current) return;
    const gen = generation.current;
    const isCurrent = () => mounted.current && gen === generation.current;

    busy.current = true;
    setLoadingMode(mode);
    try {
      const { data } = await getBooksCursor({
        keyword: keyword || undefined,
        cursor: reset ? undefined : cursor.current ?? undefined,
        size: PAGE_SIZE,
      });
      if (!isCurrent()) return;
      const page = Array.isArray(data?.books) ? data.books : [];
      cursor.current = data?.nextCursor ?? null;
      setHasMore(!!data?.hasMore);
      setBooks((prev) => (reset ? page : appendUnique(prev, page)));
      setError(null);
    } catch (e) {
      if (!isCurrent()) return;
      setError(getErrorMessage(e, '책 목록을 불러오지 못했습니다.'));
      if (mode === 'initial') setBooks([]);
    } finally {
      if (isCurrent()) {
        busy.current = false;
        setLoadingMode(null);
      }
    }
  }, [keyword, mounted]);

  useEffect(() => {
    load('initial');
  }, [load]);

  const refresh = useCallback(() => load('refresh'), [load]);
  // 오류가 난 뒤에는 자동으로 다시 시도하지 않는다 (onEndReached 무한 재시도 방지) — retryMore 로 재시도
  const loadMore = useCallback(() => {
    if (hasMore && !error) load('more');
  }, [hasMore, error, load]);
  const retryMore = useCallback(() => load('more'), [load]);

  return {
    books,
    hasMore,
    error,
    loading: loadingMode === 'initial',
    refreshing: loadingMode === 'refresh',
    loadingMore: loadingMode === 'more',
    refresh,
    loadMore,
    retryMore,
  };
}
