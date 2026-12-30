import React, { useEffect, useState } from "react";
import "./LemonSqueeze.css";

/** 짜는 동작이 끝날 때까지 걸리는 시간(ms) — 이 시간이 지난 뒤에 집필 화면으로 넘어간다 */
export const SQUEEZE_MS = 1000;

/** "움직임 줄이기"를 켠 사람에게는 보여 주지 않는다 */
export const prefersReducedMotion = () =>
  typeof window !== "undefined" && Boolean(window.matchMedia?.("(prefers-reduced-motion: reduce)").matches);

// 즙 방울이 튀는 방향 — 위쪽으로 더 많이, 양옆으로 넓게 (px)
const DROPS = [
  [-150, -70], [-105, -135], [-50, -170], [0, -190], [55, -165],
  [110, -130], [155, -65], [-175, 10], [180, 15], [-75, -60], [80, -55],
];

/**
 * 책을 만들 때 레몬을 짜는 동작 — 레몬이 꾹 눌렸다가 즙 방울이 튀고 아래로 떨어진다.
 * trigger 값이 바뀔 때마다 한 번 재생한다.
 */
const LemonSqueeze = ({ trigger }) => {
  const [playing, setPlaying] = useState(0);

  useEffect(() => {
    if (!trigger || prefersReducedMotion()) return undefined;
    setPlaying(trigger);
    const timer = setTimeout(() => setPlaying(0), SQUEEZE_MS + 200);
    return () => clearTimeout(timer);
  }, [trigger]);

  if (!playing) return null;

  return (
    <div className="squeeze" key={playing} aria-hidden="true">
      <span className="squeeze-lemon">🍋</span>
      {DROPS.map(([dx, dy], i) => (
        <span
          key={i}
          className="squeeze-drop"
          style={{ "--dx": `${dx}px`, "--dy": `${dy}px`, "--drop-delay": `${(i % 4) * 25}ms`, "--drop-size": `${8 + (i % 3) * 4}px` }}
        />
      ))}
    </div>
  );
};

export default LemonSqueeze;
