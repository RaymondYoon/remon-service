/**
 * 문장 카드 — 읽다가 고른 문장을 표지·제목과 함께 그림 한 장으로 만든다.
 * 글자 나누기·줄바꿈은 순수 함수라 따로 테스트한다 (quoteCard.test.js).
 */

export const CARD_WIDTH = 1080;
export const CARD_HEIGHT = 1350;
/** 카드 한 장에 담는 글자 수 한도 */
export const MAX_QUOTE_LENGTH = 160;

/** 문단들을 문장으로 나눈다 — 마침표·물음표·느낌표·말줄임표 뒤, 닫는 따옴표까지 한 문장 */
export const splitSentences = (paragraphs) => {
  const sentences = [];
  for (const paragraph of paragraphs || []) {
    const text = String(paragraph || "").trim();
    if (!text) continue;
    const parts = text.match(/[^.!?…]+[.!?…]+["'”’」』)]*|[^.!?…]+$/g) || [text];
    for (const part of parts) {
      const sentence = part.trim();
      if (sentence) sentences.push(sentence);
    }
  }
  return sentences;
};

/**
 * 글을 주어진 폭에 맞춰 줄로 나눈다. 띄어쓰기에서 먼저 끊고, 한 낱말이 폭보다 길면 글자 단위로 끊는다.
 * @param measure (글) => 폭(px)
 */
export const wrapText = (text, maxWidth, measure) => {
  const lines = [];
  let line = "";
  const push = () => { if (line) { lines.push(line); line = ""; } };
  for (const word of String(text || "").split(/\s+/).filter(Boolean)) {
    const candidate = line ? `${line} ${word}` : word;
    if (measure(candidate) <= maxWidth) { line = candidate; continue; }
    push();
    if (measure(word) <= maxWidth) { line = word; continue; }
    for (const ch of word) {
      if (line && measure(line + ch) > maxWidth) push();
      line += ch;
    }
  }
  push();
  return lines;
};

/** 글이 길수록 작게 — 카드 안에 다 들어가게 */
export const quoteFontSize = (length) => (length <= 40 ? 68 : length <= 90 ? 56 : 46);

const cssColor = (name, fallback) =>
  getComputedStyle(document.documentElement).getPropertyValue(name).trim() || fallback;

const loadImage = (src) =>
  new Promise((resolve, reject) => {
    const img = new Image();
    // 다른 주소의 그림을 캔버스에 그린 뒤 파일로 꺼내려면 필요하다 (Cloudinary 는 허용 헤더를 준다)
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });

const roundedRect = (ctx, x, y, w, h, r) => {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
};

/**
 * 캔버스에 카드를 그린다. 표지를 못 불러오면 표지 없이 그린다.
 * @returns 표지를 그렸는지
 */
export const drawQuoteCard = async (canvas, { quote, title, author, coverSrc }) => {
  const serif = '"Noto Serif KR", "Nanum Myeongjo", Georgia, serif';
  const sans = '"Pretendard Variable", Pretendard, "Noto Sans KR", sans-serif';
  const size = quoteFontSize(quote.length);
  try {
    await Promise.all([
      document.fonts?.load(`700 ${size}px ${serif}`, quote),
      document.fonts?.load(`600 34px ${sans}`, title),
    ]);
  } catch { /* 글꼴을 못 받아도 기본 글꼴로 그린다 */ }
  let cover = null;
  if (coverSrc) {
    try { cover = await loadImage(coverSrc); } catch { cover = null; }
  }

  canvas.width = CARD_WIDTH;
  canvas.height = CARD_HEIGHT;
  const ctx = canvas.getContext("2d");
  const paper = cssColor("--color-read-page", "#fefcf7");
  const ink = cssColor("--color-read-text", "#2c2c2c");
  const muted = cssColor("--color-read-page-num", "#7a6e63");
  const accent = cssColor("--color-primary", "#4f6f4e");
  const line = cssColor("--color-read-border-left", "#d6cfc4");

  ctx.fillStyle = paper;
  ctx.fillRect(0, 0, CARD_WIDTH, CARD_HEIGHT);
  ctx.strokeStyle = line;
  ctx.lineWidth = 2;
  ctx.strokeRect(40, 40, CARD_WIDTH - 80, CARD_HEIGHT - 80);

  const pad = 110;
  // 여는 따옴표
  ctx.fillStyle = accent;
  ctx.font = `700 180px ${serif}`;
  ctx.textBaseline = "top";
  ctx.fillText("“", pad - 14, 120);

  // 문장 — 위쪽 따옴표와 아래쪽 책 정보 사이 가운데에
  ctx.fillStyle = ink;
  ctx.font = `700 ${size}px ${serif}`;
  const lineHeight = Math.round(size * 1.7);
  const lines = wrapText(quote, CARD_WIDTH - pad * 2, (t) => ctx.measureText(t).width);
  const areaTop = 300;
  const areaBottom = CARD_HEIGHT - 330;
  let y = Math.max(areaTop, areaTop + (areaBottom - areaTop - lines.length * lineHeight) / 2);
  for (const text of lines) {
    ctx.fillText(text, pad, y);
    y += lineHeight;
  }

  // 책 정보 (표지 + 제목 + 작가)
  const footTop = CARD_HEIGHT - 290;
  ctx.fillStyle = line;
  ctx.fillRect(pad, footTop, CARD_WIDTH - pad * 2, 2);
  let textX = pad;
  if (cover) {
    const cw = 120;
    const ch = 180;
    const cy = footTop + 36;
    ctx.save();
    roundedRect(ctx, pad, cy, cw, ch, 10);
    ctx.clip();
    // 표지를 칸에 꽉 차게 (비율 유지, 넘치는 쪽은 잘라 냄)
    const scale = Math.max(cw / cover.width, ch / cover.height);
    const dw = cover.width * scale;
    const dh = cover.height * scale;
    ctx.drawImage(cover, pad + (cw - dw) / 2, cy + (ch - dh) / 2, dw, dh);
    ctx.restore();
    textX = pad + cw + 32;
  }
  const textWidth = CARD_WIDTH - pad - textX;
  ctx.fillStyle = ink;
  ctx.font = `700 40px ${serif}`;
  const titleLines = wrapText(title || "", textWidth, (t) => ctx.measureText(t).width).slice(0, 2);
  let ty = footTop + 56;
  for (const text of titleLines) {
    ctx.fillText(text, textX, ty);
    ty += 56;
  }
  ctx.fillStyle = muted;
  ctx.font = `500 30px ${sans}`;
  if (author) ctx.fillText(author, textX, ty + 6);

  ctx.fillStyle = accent;
  ctx.font = `700 30px ${sans}`;
  ctx.textAlign = "right";
  ctx.fillText("Remon", CARD_WIDTH - pad, CARD_HEIGHT - 110);
  ctx.textAlign = "left";
  return Boolean(cover);
};

/** 캔버스를 PNG 파일로 — 표지 때문에 꺼낼 수 없으면(보안 제한) null */
export const canvasToBlob = (canvas) =>
  new Promise((resolve) => {
    try {
      canvas.toBlob((blob) => resolve(blob), "image/png");
    } catch {
      resolve(null);
    }
  });
