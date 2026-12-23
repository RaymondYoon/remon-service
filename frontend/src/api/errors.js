/**
 * 백엔드 오류 응답({ error, code })에서 사용자에게 보여 줄 메시지를 꺼낸다.
 * 서버가 이유를 알려 주지 않았으면 fallback 을 쓴다.
 */
export function getErrorMessage(error, fallback = "요청을 처리하지 못했습니다.") {
  const data = error?.response?.data;
  return data?.error || data?.message || fallback;
}
