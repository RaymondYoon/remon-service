/** 표시용 작가 이름 */
export const getAuthorName = (book) => book?.authorNickname || book?.author || '익명';

/** 평점이 있으면 "4.5" 형태 문자열, 없으면 null */
export const formatRating = (rating) =>
  typeof rating === 'number' && rating > 0 ? rating.toFixed(1) : null;
