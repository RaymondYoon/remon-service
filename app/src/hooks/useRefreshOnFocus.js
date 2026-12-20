import { useCallback, useRef } from 'react';
import { useFocusEffect } from '@react-navigation/native';

/**
 * 화면에 다시 들어올 때마다 refetch 를 호출한다 (최초 진입은 건너뜀 — 마운트 시 로드와 중복 방지).
 * 탭 화면은 한 번 마운트되면 유지되므로, 다른 화면에서 바뀐 데이터를 반영하려면 필요하다.
 */
export default function useRefreshOnFocus(refetch) {
  const isFirstFocus = useRef(true);
  useFocusEffect(
    useCallback(() => {
      if (isFirstFocus.current) {
        isFirstFocus.current = false;
        return;
      }
      refetch();
    }, [refetch]),
  );
}
