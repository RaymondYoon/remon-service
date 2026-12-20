import { useCallback, useEffect, useRef, useState } from 'react';
import { Animated } from 'react-native';
import useIsMounted from './useIsMounted';

const SPRING = { useNativeDriver: true, speed: 20, bounciness: 0 };

const clamp = (value, max) => Math.max(0, Math.min(value, max));

/**
 * 페이지 넘김 상태 + 슬라이드 애니메이션.
 * 현재 페이지가 밀려 나가는 동안 새 페이지(incomingPage)가 반대편에서 들어온다.
 *
 * @returns {{ currentPage, incomingPage, currentAnim, incomingAnim, turn }}  turn('next' | 'prev')
 */
export default function usePageTurn({ pageCount, width, initialPage = 0, onPageChange }) {
  const lastIndex = Math.max(0, pageCount - 1);
  const [currentPage, setCurrentPage] = useState(() => clamp(initialPage, lastIndex));
  const [incomingPage, setIncomingPage] = useState(null);

  const currentAnim = useRef(new Animated.Value(0)).current;
  const incomingAnim = useRef(new Animated.Value(0)).current;
  const animating = useRef(false);
  const mounted = useIsMounted();

  const onPageChangeRef = useRef(onPageChange);
  onPageChangeRef.current = onPageChange;

  // 화면 크기 변화로 페이지 수가 줄면 범위 안으로 보정
  useEffect(() => {
    setCurrentPage((page) => clamp(page, lastIndex));
  }, [lastIndex]);

  const turn = useCallback((direction) => {
    if (animating.current) return;
    const next = direction === 'next' ? currentPage + 1 : currentPage - 1;
    if (next < 0 || next > lastIndex) return;

    animating.current = true;
    const outTo = direction === 'next' ? -width : width;
    currentAnim.setValue(0);
    incomingAnim.setValue(-outTo);
    setIncomingPage(next);

    Animated.parallel([
      Animated.spring(currentAnim, { ...SPRING, toValue: outTo }),
      Animated.spring(incomingAnim, { ...SPRING, toValue: 0 }),
    ]).start(({ finished }) => {
      // 중단된 경우에도 잠금은 반드시 풀어야 이후 넘김이 막히지 않는다
      animating.current = false;
      if (!mounted.current) return;
      currentAnim.setValue(0);
      incomingAnim.setValue(0);
      setIncomingPage(null);
      if (finished) {
        setCurrentPage(next);
        onPageChangeRef.current?.(next);
      }
    });
  }, [currentPage, lastIndex, width, currentAnim, incomingAnim, mounted]);

  return { currentPage, incomingPage, currentAnim, incomingAnim, turn };
}
