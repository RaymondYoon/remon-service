// API 주소: EXPO_PUBLIC_API_URL 환경변수 (app/.env 또는 EAS 환경변수) — 없으면 운영 서버
// Expo가 번들 시점에 process.env.EXPO_PUBLIC_* 를 인라인하므로 반드시 이 형태 그대로 참조해야 한다.
const DEFAULT_API_URL = 'https://remon-service-production.up.railway.app';
export const API_BASE_URL = process.env.EXPO_PUBLIC_API_URL || DEFAULT_API_URL;

// 공유 링크에 쓰는 웹 주소
export const WEB_BASE_URL = 'https://remon-service.vercel.app';

export const API_TIMEOUT_MS = 15000;
