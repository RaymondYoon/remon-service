// 화면 표시용 숫자·시간 포맷

/** 조회수 등 큰 수를 짧게: 980 → "980", 12,300 → "1.2만" */
export function formatCount(n) {
  if (n == null || Number.isNaN(Number(n))) return "0";
  const num = Number(n);
  if (num >= 10000) return `${(num / 10000).toFixed(num >= 100000 ? 0 : 1).replace(/\.0$/, "")}만`;
  return num.toLocaleString("ko-KR");
}

/** 한국어 본문 읽는 시간(분) — 분당 약 500자 기준, 최소 1분 */
export const READ_CHARS_PER_MINUTE = 500;

export function readingMinutes(text) {
  if (!text) return 0;
  return Math.max(1, Math.round(text.replace(/\s+/g, "").length / READ_CHARS_PER_MINUTE));
}

/** 본문을 빈 줄 기준 문단 배열로 */
export function splitParagraphs(text) {
  if (!text) return [];
  return text
    .replace(/\*\*(.+?)\*\*/g, "$1")
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean);
}
