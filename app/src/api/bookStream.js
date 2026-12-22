import { API_BASE_URL } from '../constants/config';
import { getToken } from '../utils/auth';
import { createSseParser } from '../utils/sseParser';

/**
 * 책 생성 진행 상황 실시간 스트림(SSE)을 연다.
 *
 * React Native 에는 EventSource·fetch 스트림이 없어 XMLHttpRequest 의 onprogress 로 누적 응답을 읽는다.
 * 스트림은 "보여주기"용이다 — 연결하지 못하거나 끊겨도 상태 폴링(useBookGeneration)이 완료를 감지하므로
 * 여기서는 오류를 던지지 않는다.
 *
 * @param onEvent(event, data)  snapshot / title / delta / reset / step / done / failed
 * @returns 연결을 닫는 함수
 */
export function openGenerationStream(bookId, onEvent) {
  let xhr = null;
  let closed = false;

  getToken()
    .then((token) => {
      if (closed) return;
      const feed = createSseParser(({ event, data }) => {
        let parsed = {};
        try {
          parsed = data ? JSON.parse(data) : {};
        } catch {
          return; // 해석할 수 없는 이벤트는 건너뛴다
        }
        onEvent(event, parsed);
      });

      let read = 0;
      const drain = () => {
        const text = xhr.responseText || '';
        if (text.length > read) {
          feed(text.slice(read));
          read = text.length;
        }
      };

      xhr = new XMLHttpRequest();
      xhr.open('GET', `${API_BASE_URL}/api/books/${bookId}/stream`);
      xhr.setRequestHeader('Authorization', `Bearer ${token}`);
      xhr.setRequestHeader('Accept', 'text/event-stream');
      xhr.onprogress = drain;
      xhr.onload = drain;
      xhr.onerror = () => {};
      xhr.send();
    })
    .catch(() => {});

  return () => {
    closed = true;
    if (xhr) xhr.abort();
  };
}
