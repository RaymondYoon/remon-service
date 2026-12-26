/**
 * 표지 그림 주소를 화면에 필요한 크기로 줄인 주소로 바꾼다.
 * 원본은 1024x1536 PNG(약 1.8MB)라 그대로 쓰면 목록이 느리다 — Cloudinary 가 주소만으로 크기·형식을 바꿔 준다.
 * (f_auto: 브라우저가 받는 가벼운 형식, q_auto: 화질 자동, w_: 가로 폭)
 * Cloudinary 주소가 아니거나 이미 변환이 붙은 주소는 그대로 돌려준다.
 */
const UPLOAD = "/image/upload/";

export const coverUrl = (url, width = 400) => {
  if (!url || !url.includes("res.cloudinary.com")) return url;
  const at = url.indexOf(UPLOAD);
  if (at < 0) return url;
  const rest = url.slice(at + UPLOAD.length);
  // 변환이 이미 붙어 있으면(버전 v123 이나 폴더가 아닌 "f_auto,..." 꼴) 건드리지 않는다
  if (/^[a-z]{1,3}_[^/]+\//.test(rest)) return url;
  return `${url.slice(0, at + UPLOAD.length)}f_auto,q_auto,w_${width}/${rest}`;
};

/** 표지 크기 — 화면에 보이는 폭의 2배쯤(선명한 화면 대응) */
export const COVER_WIDTH = { thumb: 160, card: 400, detail: 720, ambient: 64 };
