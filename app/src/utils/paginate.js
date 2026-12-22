// 본문 페이지 분할 (순수 함수). 화면 크기에서 한 페이지에 들어갈 글자 수를 추정해 문단 단위로 나눈다.

export const READER_LAYOUT = {
  fontSize: 16,
  lineHeight: 28,
  horizontalPadding: 28,
  // 한글 한 글자의 평균 폭 비율 (fontSize 대비)
  charWidthRatio: 0.98,
  minCharsPerPage: 200,
};

/** 글자 크기에 맞춘 뷰어 레이아웃 (줄 간격은 글자 크기의 1.75배) */
export const readerLayout = (fontSize = READER_LAYOUT.fontSize) => ({
  ...READER_LAYOUT,
  fontSize,
  lineHeight: Math.round(fontSize * 1.75),
});

export function estimateCharsPerPage(pageWidth, pageHeight, layout = READER_LAYOUT) {
  const contentWidth = pageWidth - layout.horizontalPadding * 2;
  const charsPerLine = Math.floor(contentWidth / (layout.fontSize * layout.charWidthRatio));
  const linesPerPage = Math.floor(pageHeight / layout.lineHeight);
  return Math.max(layout.minCharsPerPage, charsPerLine * linesPerPage);
}

/** 마크다운 강조 기호 제거 + 과도한 빈 줄 정리 */
export function cleanContent(content) {
  return (content ?? '')
    .replace(/\*\*(.+?)\*\*/g, '$1')
    .replace(/\*(.+?)\*/g, '$1')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export const splitParagraphs = (text) =>
  (text ?? '').split(/\n{2,}/).map((p) => p.trim()).filter(Boolean);

/** 본문을 문단 경계에서 charsPerPage 이하가 되도록 페이지 배열로 나눈다. */
export function paginate(content, charsPerPage) {
  const paragraphs = splitParagraphs(cleanContent(content));
  const pages = [];
  let current = '';
  for (const paragraph of paragraphs) {
    const candidate = current ? `${current}\n\n${paragraph}` : paragraph;
    if (candidate.length > charsPerPage && current) {
      pages.push(current);
      current = paragraph;
    } else {
      current = candidate;
    }
  }
  if (current) pages.push(current);
  return pages;
}
