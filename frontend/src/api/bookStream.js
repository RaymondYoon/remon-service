import { createSseParser } from "../utils/sseParser";
import { getToken } from "../utils/auth";

const BASE_URL = process.env.REACT_APP_API_URL || "http://localhost:8080";

/**
 * 책 생성 진행 상황 실시간 스트림(SSE)을 연다.
 *
 * 브라우저 EventSource 는 Authorization 헤더를 보낼 수 없어 fetch 로 직접 읽는다.
 * 스트림은 "보여주기"용이다 — 연결하지 못하거나 중간에 끊겨도 호출부의 상태 폴링이 완료를 감지하므로,
 * 여기서는 오류를 던지지 않고 onClose 만 알린다.
 *
 * @param {number|string} bookId
 * @param {(event: string, data: object) => void} onEvent  snapshot / title / delta / reset / step / done / failed
 * @param {() => void} [onClose] 스트림이 끝났을 때 (정상 종료·오류 모두)
 * @returns {() => void} 연결을 닫는 함수
 */
export function openGenerationStream(bookId, onEvent, onClose) {
  const controller = new AbortController();

  (async () => {
    try {
      const response = await fetch(`${BASE_URL}/api/books/${bookId}/stream`, {
        headers: { Authorization: `Bearer ${getToken()}`, Accept: "text/event-stream" },
        signal: controller.signal,
      });
      if (!response.ok || !response.body) return;

      const feed = createSseParser(({ event, data }) => {
        let parsed = {};
        try {
          parsed = data ? JSON.parse(data) : {};
        } catch {
          return; // 해석할 수 없는 이벤트는 건너뛴다
        }
        onEvent(event, parsed);
      });

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        feed(decoder.decode(value, { stream: true }));
      }
    } catch {
      // 중단(abort)·네트워크 오류 — 폴링이 이어받는다
    } finally {
      if (!controller.signal.aborted && onClose) onClose();
    }
  })();

  return () => controller.abort();
}
