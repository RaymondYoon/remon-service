// 웹을 홈 화면 앱으로 설치하기 — 브라우저가 보내는 설치 가능 신호(beforeinstallprompt)를 잡아 둔다.
// 신호는 페이지가 열릴 때 한 번 오므로, 화면 컴포넌트가 아니라 앱 시작 시(index.js)부터 듣는다.
let deferredPrompt = null;
const listeners = new Set();
const notify = () => listeners.forEach((fn) => fn());

if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    deferredPrompt = e;
    notify();
  });
  window.addEventListener("appinstalled", () => {
    deferredPrompt = null;
    notify();
  });
}

/** 이미 홈 화면 앱으로 열려 있는지 */
export const isStandalone = () =>
  typeof window !== "undefined" &&
  (window.matchMedia?.("(display-mode: standalone)").matches || window.navigator.standalone === true);

/** 아이폰·아이패드 — 설치 신호가 없어서 "공유 → 홈 화면에 추가"를 안내해야 한다 */
export const isIos = () =>
  typeof navigator !== "undefined" &&
  (/iphone|ipad|ipod/i.test(navigator.userAgent) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1));

export const canPromptInstall = () => deferredPrompt !== null;

/** 설치 창을 띄운다. 사용자가 설치를 받아들이면 true */
export const promptInstall = async () => {
  if (!deferredPrompt) return false;
  const prompt = deferredPrompt;
  deferredPrompt = null;
  notify();
  prompt.prompt();
  const choice = await prompt.userChoice;
  return choice?.outcome === "accepted";
};

export const subscribeInstall = (fn) => {
  listeners.add(fn);
  return () => listeners.delete(fn);
};
