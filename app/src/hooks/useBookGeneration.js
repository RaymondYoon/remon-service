import { useCallback, useEffect, useRef, useState } from 'react';
import { generateBook, getGenerationStatus } from '../api/bookApi';
import { getErrorMessage } from '../api/errors';
import useIsMounted from './useIsMounted';

const POLL_INTERVAL_MS = 3000;
// 서버는 15분 넘게 멈춘 생성을 FAILED 로 정리하므로 그보다 조금 길게 기다린다
const MAX_POLL_ATTEMPTS = 320;
// 일시적인 네트워크 오류로 폴링을 바로 포기하지 않는다
const MAX_CONSECUTIVE_ERRORS = 3;

/**
 * 책 생성 요청 + 상태 폴링.
 *
 * @param onDone(bookId)   생성 완료
 * @param onFailed(message) 요청 실패 / 생성 실패 / 시간 초과
 * @returns {{ generating, step, start }}  step: 'TEXT' | 'IMAGE' | null
 */
export default function useBookGeneration({ onDone, onFailed }) {
  const [step, setStep] = useState(null);
  const timer = useRef(null);
  const runId = useRef(0);
  const mounted = useIsMounted();

  // 콜백은 최신 것을 참조 (폴링 도중 리렌더돼도 안전)
  const callbacks = useRef({ onDone, onFailed });
  callbacks.current = { onDone, onFailed };

  const stopPolling = useCallback(() => {
    clearTimeout(timer.current);
    timer.current = null;
  }, []);

  // 언마운트 시 폴링 중단
  useEffect(() => () => {
    runId.current += 1;
    clearTimeout(timer.current);
  }, []);

  const start = useCallback(async (payload) => {
    stopPolling();
    const id = ++runId.current;
    const isCurrent = () => mounted.current && id === runId.current;

    const finish = (callbackName, arg) => {
      if (!isCurrent()) return;
      stopPolling();
      setStep(null);
      callbacks.current[callbackName]?.(arg);
    };

    setStep('TEXT');

    let bookId;
    try {
      const { data } = await generateBook(payload);
      bookId = data?.id;
    } catch (e) {
      finish('onFailed', getErrorMessage(e, '생성 요청에 실패했습니다.'));
      return;
    }
    if (!bookId) {
      finish('onFailed', '생성 요청은 성공했지만 책 ID를 받지 못했습니다. 다시 시도해주세요.');
      return;
    }

    let attempts = 0;
    let consecutiveErrors = 0;

    const poll = async () => {
      if (!isCurrent()) return;
      if (attempts >= MAX_POLL_ATTEMPTS) {
        finish('onFailed', '생성이 오래 걸리고 있어요. 잠시 후 홈에서 확인해주세요.');
        return;
      }
      attempts += 1;
      try {
        const { data } = await getGenerationStatus(bookId);
        if (!isCurrent()) return;
        consecutiveErrors = 0;
        if (data?.status === 'DONE') {
          finish('onDone', bookId);
          return;
        }
        if (data?.status === 'FAILED') {
          finish('onFailed', '소설 생성에 실패했습니다. 사용한 레몬은 돌려드렸어요.');
          return;
        }
        if (data?.step === 'IMAGE') setStep('IMAGE');
      } catch (e) {
        if (!isCurrent()) return;
        consecutiveErrors += 1;
        if (consecutiveErrors >= MAX_CONSECUTIVE_ERRORS) {
          finish('onFailed', getErrorMessage(e, '상태 확인 중 오류가 발생했습니다. 잠시 후 홈에서 확인해주세요.'));
          return;
        }
      }
      timer.current = setTimeout(poll, POLL_INTERVAL_MS);
    };

    timer.current = setTimeout(poll, POLL_INTERVAL_MS);
  }, [mounted, stopPolling]);

  return { generating: step !== null, step, start };
}
