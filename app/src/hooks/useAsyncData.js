import { useCallback, useEffect, useRef, useState } from 'react';
import { getErrorMessage } from '../api/errors';
import useIsMounted from './useIsMounted';

/**
 * 화면 데이터 로딩 공용 훅: 로딩/오류/당겨서 새로고침 상태를 관리한다.
 * - 늦게 도착한 이전 요청의 응답과 언마운트 후 응답은 무시한다.
 *
 * @param fetcher 데이터를 반환하는 async 함수
 * @param deps    fetcher 가 의존하는 값 (바뀌면 다시 로드)
 * @param options.errorMessage 서버 메시지가 없을 때 보여줄 문구
 * @returns {{ data, loading, error, refreshing, refresh, reload }}
 *   reload({ silent }) — silent 면 로딩 표시 없이 기존 데이터를 유지한 채 갱신
 */
export default function useAsyncData(fetcher, deps = [], { errorMessage } = {}) {
  const [state, setState] = useState({ data: null, loading: true, error: null });
  const [refreshing, setRefreshing] = useState(false);
  const requestId = useRef(0);
  const mounted = useIsMounted();

  // eslint-disable-next-line react-hooks/exhaustive-deps
  const fetchData = useCallback(fetcher, deps);

  const reload = useCallback(async ({ silent = false } = {}) => {
    const id = ++requestId.current;
    const isCurrent = () => mounted.current && id === requestId.current;
    if (!silent) setState((prev) => ({ ...prev, loading: true, error: null }));
    try {
      const data = await fetchData();
      if (isCurrent()) setState({ data, loading: false, error: null });
    } catch (e) {
      if (!isCurrent()) return;
      const message = getErrorMessage(e, errorMessage);
      // 조용한 갱신 실패는 기존 데이터를 유지한다
      setState((prev) => (silent && prev.data != null
        ? { ...prev, loading: false }
        : { data: null, loading: false, error: message }));
    }
  }, [fetchData, errorMessage, mounted]);

  useEffect(() => {
    reload();
  }, [reload]);

  const refresh = useCallback(async () => {
    setRefreshing(true);
    await reload({ silent: true });
    if (mounted.current) setRefreshing(false);
  }, [reload, mounted]);

  return { ...state, refreshing, refresh, reload };
}
