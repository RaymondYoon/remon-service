import React from "react";
import "./Avatar.css";

/**
 * 프로필 캐릭터 — 서버에는 키만 저장하고 그림은 여기서 그린다 (백엔드 `Avatar` 의 키와 같아야 함).
 * 색은 캐릭터 그림 고유의 고정값이라 테마 변수를 쓰지 않는다 (라이트·다크에서 같은 그림).
 */
const INK = "#3b2f2a";
const BLUSH = "#ff9aa2";

const Eyes = ({ y = 34, gap = 8, r = 2.6 }) => (
  <>
    <circle cx={32 - gap} cy={y} r={r} fill={INK} />
    <circle cx={32 + gap} cy={y} r={r} fill={INK} />
    <circle cx={32 - gap + 0.9} cy={y - 0.9} r={r * 0.35} fill="#fff" />
    <circle cx={32 + gap + 0.9} cy={y - 0.9} r={r * 0.35} fill="#fff" />
  </>
);

const Blush = ({ y = 40, gap = 13 }) => (
  <>
    <ellipse cx={32 - gap} cy={y} rx="3.4" ry="2.2" fill={BLUSH} opacity="0.55" />
    <ellipse cx={32 + gap} cy={y} rx="3.4" ry="2.2" fill={BLUSH} opacity="0.55" />
  </>
);

const Smile = ({ y = 40, w = 4 }) => (
  <path d={`M${32 - w} ${y} Q32 ${y + w} ${32 + w} ${y}`} fill="none" stroke={INK} strokeWidth="1.8" strokeLinecap="round" />
);

export const AVATARS = [
  {
    key: "lemon",
    label: "레몬",
    bg: "#fff3c4",
    art: (
      <>
        <path d="M33 17 Q41 8 49 13 Q43 21 33 17Z" fill="#6fae5c" />
        <ellipse cx="12.5" cy="37" rx="4" ry="3.4" fill="#f4c92f" />
        <ellipse cx="51.5" cy="37" rx="4" ry="3.4" fill="#f4c92f" />
        <ellipse cx="32" cy="37" rx="19" ry="16.5" fill="#f9d93f" />
        <ellipse cx="24" cy="28" rx="6" ry="3" fill="#fff" opacity="0.45" transform="rotate(-24 24 28)" />
        <Eyes y={36} />
        <Blush y={42} />
        <Smile y={41} />
      </>
    ),
  },
  {
    key: "cat",
    label: "고양이",
    bg: "#ffe3d1",
    art: (
      <>
        <path d="M14 30 L15 11 L29 21Z" fill="#f6a65b" />
        <path d="M50 30 L49 11 L35 21Z" fill="#f6a65b" />
        <path d="M17.5 24 L18 15.5 L24.5 20.5Z" fill="#ffc9c2" />
        <path d="M46.5 24 L46 15.5 L39.5 20.5Z" fill="#ffc9c2" />
        <circle cx="32" cy="37" r="18" fill="#f6a65b" />
        <path d="M28 20 L32 26 L36 20" fill="none" stroke="#d98538" strokeWidth="2" strokeLinecap="round" />
        <Eyes y={35} />
        <Blush y={41} />
        <path d="M30.4 39.5 h3.2 l-1.6 2Z" fill="#e5767c" />
        <path d="M32 41.5 Q30 45 27.5 43 M32 41.5 Q34 45 36.5 43" fill="none" stroke={INK} strokeWidth="1.5" strokeLinecap="round" />
      </>
    ),
  },
  {
    key: "bear",
    label: "곰",
    bg: "#eedfce",
    art: (
      <>
        <circle cx="17" cy="20" r="7.5" fill="#a9764b" />
        <circle cx="47" cy="20" r="7.5" fill="#a9764b" />
        <circle cx="17" cy="20" r="3.6" fill="#e8cdb0" />
        <circle cx="47" cy="20" r="3.6" fill="#e8cdb0" />
        <circle cx="32" cy="37" r="18" fill="#a9764b" />
        <ellipse cx="32" cy="42.5" rx="8" ry="6.2" fill="#e8cdb0" />
        <Eyes y={34} />
        <Blush y={40} gap={14} />
        <ellipse cx="32" cy="39.6" rx="2.6" ry="1.9" fill={INK} />
        <Smile y={43.5} w={3} />
      </>
    ),
  },
  {
    key: "rabbit",
    label: "토끼",
    bg: "#fbe1ea",
    art: (
      <>
        <ellipse cx="24" cy="16" rx="5.5" ry="13" fill="#fff" transform="rotate(-8 24 16)" />
        <ellipse cx="40" cy="16" rx="5.5" ry="13" fill="#fff" transform="rotate(8 40 16)" />
        <ellipse cx="24" cy="17" rx="2.4" ry="8.5" fill="#ffc2cf" transform="rotate(-8 24 17)" />
        <ellipse cx="40" cy="17" rx="2.4" ry="8.5" fill="#ffc2cf" transform="rotate(8 40 17)" />
        <circle cx="32" cy="40" r="17" fill="#fff" />
        <Eyes y={38} />
        <Blush y={44} />
        <ellipse cx="32" cy="42.4" rx="1.8" ry="1.3" fill="#f08a9b" />
        <path d="M32 43.7 Q30.2 46.6 28 45 M32 43.7 Q33.8 46.6 36 45" fill="none" stroke={INK} strokeWidth="1.5" strokeLinecap="round" />
      </>
    ),
  },
  {
    key: "fox",
    label: "여우",
    bg: "#ffe9cf",
    art: (
      <>
        <path d="M12 31 L13 9 L29 21Z" fill="#ee7a2e" />
        <path d="M52 31 L51 9 L35 21Z" fill="#ee7a2e" />
        <path d="M14.6 18 L13.6 10.5 L19.5 14.6Z" fill={INK} />
        <path d="M49.4 18 L50.4 10.5 L44.5 14.6Z" fill={INK} />
        <circle cx="32" cy="37" r="18" fill="#ee7a2e" />
        <path d="M14.6 41 Q22 36 32 44 Q42 36 49.4 41 Q46 55 32 55 Q18 55 14.6 41Z" fill="#fff" />
        <Eyes y={34} />
        <Blush y={43} gap={12} />
        <ellipse cx="32" cy="44.2" rx="2.3" ry="1.7" fill={INK} />
        <Smile y={47} w={2.6} />
      </>
    ),
  },
  {
    key: "penguin",
    label: "펭귄",
    bg: "#d9eaf7",
    art: (
      <>
        <circle cx="32" cy="36" r="19" fill="#2f3b52" />
        <circle cx="25" cy="37" r="9.5" fill="#fff" />
        <circle cx="39" cy="37" r="9.5" fill="#fff" />
        <ellipse cx="32" cy="44" rx="13" ry="9.5" fill="#fff" />
        <Eyes y={35} gap={7.5} />
        <Blush y={42} gap={12.5} />
        <path d="M28.6 39.6 h6.8 l-3.4 4.4Z" fill="#f7a531" strokeLinejoin="round" stroke="#f7a531" strokeWidth="1.2" />
      </>
    ),
  },
  {
    key: "frog",
    label: "개구리",
    bg: "#dff2d5",
    art: (
      <>
        <circle cx="21" cy="23" r="8.5" fill="#6dbe5b" />
        <circle cx="43" cy="23" r="8.5" fill="#6dbe5b" />
        <ellipse cx="32" cy="39" rx="21" ry="16.5" fill="#6dbe5b" />
        <circle cx="21" cy="23" r="5.2" fill="#fff" />
        <circle cx="43" cy="23" r="5.2" fill="#fff" />
        <circle cx="21.6" cy="23.6" r="2.6" fill={INK} />
        <circle cx="42.4" cy="23.6" r="2.6" fill={INK} />
        <Blush y={41} gap={15} />
        <path d="M22 40 Q32 49 42 40" fill="none" stroke={INK} strokeWidth="1.9" strokeLinecap="round" />
      </>
    ),
  },
  {
    key: "chick",
    label: "병아리",
    bg: "#fff1b8",
    art: (
      <>
        <path d="M32 19 Q28 10 33 9 Q32 13 36 11 Q36 16 32 19Z" fill="#f9c22b" />
        <circle cx="32" cy="37" r="18.5" fill="#ffd84d" />
        <ellipse cx="14.5" cy="42" rx="3.4" ry="6" fill="#f9c22b" transform="rotate(18 14.5 42)" />
        <ellipse cx="49.5" cy="42" rx="3.4" ry="6" fill="#f9c22b" transform="rotate(-18 49.5 42)" />
        <Eyes y={34} gap={8.5} />
        <Blush y={41} gap={13.5} />
        <path d="M27.8 39 L32 37 L36.2 39 L32 43.2Z" fill="#f58a1f" />
      </>
    ),
  },
  {
    key: "panda",
    label: "판다",
    bg: "#e4ecef",
    art: (
      <>
        <circle cx="16.5" cy="20" r="7.5" fill={INK} />
        <circle cx="47.5" cy="20" r="7.5" fill={INK} />
        <circle cx="32" cy="37" r="18.5" fill="#fff" />
        <ellipse cx="23.5" cy="35" rx="5.2" ry="6.4" fill={INK} transform="rotate(18 23.5 35)" />
        <ellipse cx="40.5" cy="35" rx="5.2" ry="6.4" fill={INK} transform="rotate(-18 40.5 35)" />
        <circle cx="24" cy="34.5" r="2" fill="#fff" />
        <circle cx="40" cy="34.5" r="2" fill="#fff" />
        <Blush y={44} gap={12} />
        <ellipse cx="32" cy="41.5" rx="2.4" ry="1.7" fill={INK} />
        <Smile y={44.5} w={3} />
      </>
    ),
  },
  {
    key: "koala",
    label: "코알라",
    bg: "#e5e8f1",
    art: (
      <>
        <circle cx="14.5" cy="26" r="10" fill="#9aa3b2" />
        <circle cx="49.5" cy="26" r="10" fill="#9aa3b2" />
        <circle cx="14.5" cy="26" r="5.4" fill="#f3d9dc" />
        <circle cx="49.5" cy="26" r="5.4" fill="#f3d9dc" />
        <circle cx="32" cy="37" r="18" fill="#9aa3b2" />
        <Eyes y={34} gap={9} />
        <Blush y={42} gap={14} />
        <ellipse cx="32" cy="40" rx="4" ry="5.6" fill={INK} />
        <ellipse cx="30.8" cy="37.6" rx="1.1" ry="1.5" fill="#fff" opacity="0.35" />
      </>
    ),
  },
  {
    key: "owl",
    label: "부엉이",
    bg: "#eadff6",
    art: (
      <>
        <path d="M14 27 L16 10 L28 21Z" fill="#8b6bb1" />
        <path d="M50 27 L48 10 L36 21Z" fill="#8b6bb1" />
        <circle cx="32" cy="37" r="18.5" fill="#8b6bb1" />
        <ellipse cx="32" cy="47" rx="11" ry="7.5" fill="#d9c8ee" />
        <circle cx="23.5" cy="34" r="8.2" fill="#fff" />
        <circle cx="40.5" cy="34" r="8.2" fill="#fff" />
        <circle cx="24.5" cy="34.5" r="3.4" fill={INK} />
        <circle cx="39.5" cy="34.5" r="3.4" fill={INK} />
        <circle cx="25.6" cy="33.3" r="1.1" fill="#fff" />
        <circle cx="40.6" cy="33.3" r="1.1" fill="#fff" />
        <path d="M29.4 39.4 h5.2 l-2.6 4.2Z" fill="#f7a531" stroke="#f7a531" strokeWidth="1" strokeLinejoin="round" />
      </>
    ),
  },
];

export const DEFAULT_AVATAR = "lemon";

const BY_KEY = new Map(AVATARS.map((a) => [a.key, a]));

/** name: 캐릭터 키 (없거나 모르는 값이면 레몬), size: 기본(40px) | "lg" | "xl" */
const Avatar = ({ name, size, className = "" }) => {
  const avatar = BY_KEY.get(name) || BY_KEY.get(DEFAULT_AVATAR);
  const cls = ["avatar", "avatar--art", size && `avatar--${size}`, className].filter(Boolean).join(" ");
  return (
    <span className={cls} role="img" aria-label={`${avatar.label} 프로필`}>
      <svg viewBox="0 0 64 64" aria-hidden="true" focusable="false">
        <rect width="64" height="64" fill={avatar.bg} />
        {avatar.art}
      </svg>
    </span>
  );
};

export default React.memo(Avatar);
