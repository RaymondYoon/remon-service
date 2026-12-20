import { useCallback } from 'react';
import { getLemon } from '../api/userApi';
import useAsyncData from './useAsyncData';
import useRefreshOnFocus from './useRefreshOnFocus';

const fetchLemon = () => getLemon().then((res) => res.data);

/** 레몬 잔량 ({ lemonCount, maxDaily, usedToday }) — 화면에 돌아올 때마다 갱신 */
export default function useLemon() {
  const { data: lemon, reload } = useAsyncData(fetchLemon, []);
  const reloadLemon = useCallback(() => reload({ silent: true }), [reload]);
  useRefreshOnFocus(reloadLemon);
  return { lemon, reloadLemon };
}
