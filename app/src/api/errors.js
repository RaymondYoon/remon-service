/**
 * 백엔드 오류 응답({ error, code })에서 사용자에게 보여줄 메시지를 꺼낸다.
 * 응답이 없으면(네트워크 오류·타임아웃) 네트워크 안내 문구, 그 외에는 fallback.
 */
export function getErrorMessage(error, fallback = '요청을 처리하지 못했습니다.') {
  const data = error?.response?.data;
  if (data?.error) return data.error;
  if (data?.message) return data.message;
  if (error?.request && !error.response) return '네트워크 연결을 확인해주세요.';
  return fallback;
}

/** 백엔드 오류 코드 (예: LEMON_INSUFFICIENT), 없으면 null */
export const getErrorCode = (error) => error?.response?.data?.code ?? null;
