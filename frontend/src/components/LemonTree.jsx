import React, { useState, useEffect, useRef } from "react";
import "./LemonTree.css";

let fallId = 0;

// 열매 자리 (viewBox 0 0 200 220) — 앞에서부터 채운다. rotate 는 매달린 각도
const LEMON_SPOTS = [
  { x: 74, y: 104, rotate: -14 },
  { x: 128, y: 100, rotate: 12 },
  { x: 100, y: 78, rotate: -4 },
  { x: 58, y: 82, rotate: 10 },
  { x: 144, y: 80, rotate: -10 },
  { x: 86, y: 52, rotate: 8 },
  { x: 118, y: 50, rotate: -8 },
  { x: 102, y: 116, rotate: 4 },
];

// 가장자리로 삐져나온 잎 — 덩어리진 수관에 잎사귀 느낌을 준다
const LEAVES = [
  { x: 58, y: 72, rotate: -62 },
  { x: 50, y: 112, rotate: -110 },
  { x: 142, y: 70, rotate: 60 },
  { x: 152, y: 110, rotate: 112 },
  { x: 84, y: 36, rotate: -20 },
  { x: 118, y: 36, rotate: 22 },
];

const Lemon = ({ x, y, rotate, index }) => (
  <g transform={`translate(${x} ${y}) rotate(${rotate})`}>
    <g className="lemon-tree-fruit" style={{ animationDelay: `${index * -0.7}s` }}>
      <path d="M0 -15 V-9" stroke="var(--tree-leaf-deep)" strokeWidth="1.6" strokeLinecap="round" />
      <path d="M0 -13 C5 -19 11 -17 13 -13 C8 -10 3 -10 0 -13 Z" fill="var(--tree-leaf-light)" />
      {/* 레몬: 위아래가 살짝 뾰족한 타원 */}
      <path
        d="M0 -10 C6 -10 9.5 -5 9.5 1 C9.5 7 5 10.5 1.5 11.5 Q0 13.5 -1.5 11.5 C-5 10.5 -9.5 7 -9.5 1 C-9.5 -5 -6 -10 0 -10 Z"
        fill="url(#lt-lemon)"
      />
      <ellipse cx="-3.5" cy="-3" rx="2.6" ry="4" fill="var(--tree-lemon-light)" opacity="0.85" transform="rotate(24 -3.5 -3)" />
    </g>
  </g>
);

const LemonTree = ({ lemonCount = 0 }) => {
  const prevCountRef = useRef(lemonCount);
  const [falling, setFalling] = useState([]);

  useEffect(() => {
    if (prevCountRef.current > lemonCount) {
      const id = ++fallId;
      setFalling((prev) => [...prev, id]);
      setTimeout(() => setFalling((prev) => prev.filter((f) => f !== id)), 950);
    }
    prevCountRef.current = lemonCount;
  }, [lemonCount]);

  const lemons = LEMON_SPOTS.slice(0, Math.max(0, Math.min(lemonCount, LEMON_SPOTS.length)));
  const empty = lemons.length === 0;

  return (
    <div className="lemon-tree-wrap">
      <svg
        viewBox="0 0 200 220"
        className={`lemon-tree-svg${empty ? " lemon-tree-svg--empty" : ""}`}
        xmlns="http://www.w3.org/2000/svg"
        role="img"
        aria-label={empty ? "레몬이 없는 레몬트리" : `레몬 ${lemons.length}개가 열린 레몬트리`}
      >
        <defs>
          <linearGradient id="lt-lemon" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="var(--tree-lemon-light)" />
            <stop offset="0.45" stopColor="var(--tree-lemon)" />
            <stop offset="1" stopColor="var(--tree-lemon-shade)" />
          </linearGradient>
          <linearGradient id="lt-pot" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="var(--tree-pot)" />
            <stop offset="1" stopColor="var(--tree-pot-shade)" />
          </linearGradient>
        </defs>

        {/* 바닥 그림자 */}
        <ellipse className="lemon-tree-shadow" cx="100" cy="209" rx="46" ry="6" />

        {/* 줄기 · 가지 */}
        <g fill="none" stroke="var(--tree-trunk)" strokeLinecap="round">
          <path d="M100 170 C97 152 104 138 100 112" strokeWidth="7" />
          <path d="M100 142 C92 134 84 128 74 124" strokeWidth="4" />
          <path d="M101 132 C110 124 118 120 128 116" strokeWidth="4" />
        </g>

        {/* 수관: 짙은 뒤 → 중간 → 밝은 앞, 세 겹 */}
        <g className="lemon-tree-crown">
          {LEAVES.map((leaf, i) => (
            <path
              key={i}
              d="M0 0 C7 -10 7 -22 0 -30 C-7 -22 -7 -10 0 0 Z"
              transform={`translate(${leaf.x} ${leaf.y}) rotate(${leaf.rotate})`}
              fill="var(--tree-leaf)"
            />
          ))}
          <g fill="var(--tree-leaf-deep)">
            <circle cx="100" cy="76" r="50" />
            <circle cx="62" cy="94" r="32" />
            <circle cx="138" cy="94" r="32" />
          </g>
          <g fill="var(--tree-leaf)">
            <circle cx="100" cy="66" r="40" />
            <circle cx="68" cy="84" r="26" />
            <circle cx="132" cy="84" r="26" />
            <circle cx="100" cy="100" r="28" />
          </g>
          <g fill="var(--tree-leaf-light)">
            <circle cx="84" cy="52" r="20" opacity="0.26" />
            <circle cx="120" cy="62" r="12" opacity="0.2" />
            <circle cx="66" cy="78" r="9" opacity="0.18" />
          </g>
          {lemons.map((spot, i) => (
            <Lemon key={i} index={i} {...spot} />
          ))}
        </g>

        {/* 화분 */}
        <path d="M76 176 H124 L119 203 Q118 208 113 208 H87 Q82 208 81 203 Z" fill="url(#lt-pot)" />
        <rect x="70" y="166" width="60" height="12" rx="5" fill="var(--tree-pot)" />
        <rect x="70" y="174" width="60" height="4" rx="2" fill="var(--tree-pot-shade)" opacity="0.6" />
      </svg>

      {/* 레몬을 쓰면 하나가 떨어진다 */}
      {falling.map((id) => (
        <span key={id} className="lemon-tree-falling" aria-hidden="true">🍋</span>
      ))}
    </div>
  );
};

export default LemonTree;
