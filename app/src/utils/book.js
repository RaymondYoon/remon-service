/** 표시용 작가 이름 */
export const getAuthorName = (book) => book?.authorNickname || book?.author || '익명';

/** 평점이 있으면 "4.5" 형태 문자열, 없으면 null */
export const formatRating = (rating) =>
  typeof rating === 'number' && rating > 0 ? rating.toFixed(1) : null;

/** 조회수 등 큰 수를 짧게: 980 → "980", 12,300 → "1.2만" (웹 utils/format.js 와 같은 규칙) */
export const formatCount = (value) => {
  const n = Number(value);
  if (value == null || Number.isNaN(n)) return '0';
  if (n >= 10000) return `${(n / 10000).toFixed(n >= 100000 ? 0 : 1).replace(/\.0$/, '')}만`;
  return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
};

const READ_CHARS_PER_MINUTE = 500;

/** 본문 읽는 시간(분) — 공백 제외 분당 약 500자 기준, 최소 1분 */
export const readingMinutes = (content) => {
  if (!content) return 0;
  return Math.max(1, Math.round(content.replace(/\s+/g, '').length / READ_CHARS_PER_MINUTE));
};
