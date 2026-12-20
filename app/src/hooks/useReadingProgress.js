import { useCallback, useEffect, useRef } from 'react';
import { markAsDone, savePage, startReading } from '../api/libraryApi';

const SAVE_DEBOUNCE_MS = 1500;

/**
 * 읽기 진행 상황을 서재에 반영한다.
 * - 마운트 시 "읽는 중" 처리
 * - 페이지 이동은 디바운스해서 저장하고, 마지막 페이지에 도달하면 완독 처리
 * - 화면을 떠날 때 아직 저장하지 않은 페이지가 있으면 즉시 저장
 *
 * @returns reportPage(pageIndex, pageCount)
 */
export default function useReadingProgress(bookId) {
  const timer = useRef(null);
  const pending = useRef(null); // { page, isLast }

  const flush = useCallback(() => {
    clearTimeout(timer.current);
    timer.current = null;
    const target = pending.current;
    pending.current = null;
    if (!target) return;
    savePage(bookId, target.page).catch(() => {});
    if (target.isLast) markAsDone(bookId).catch(() => {});
  }, [bookId]);

  useEffect(() => {
    startReading(bookId).catch(() => {});
    return flush;
  }, [bookId, flush]);

  return useCallback((pageIndex, pageCount) => {
    pending.current = { page: pageIndex, isLast: pageIndex === pageCount - 1 };
    clearTimeout(timer.current);
    timer.current = setTimeout(flush, SAVE_DEBOUNCE_MS);
  }, [flush]);
}
