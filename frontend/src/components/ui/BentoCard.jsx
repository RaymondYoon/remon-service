import React, { forwardRef, useCallback } from "react";

const MAX_TILT = 3; // deg

const canHover = () =>
  typeof window !== "undefined" &&
  window.matchMedia?.("(hover: hover) and (pointer: fine)").matches &&
  !window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

/**
 * 1px 보더 카드 + 마우스를 따라오는 글로우 + 살짝 기울어지는 틸트.
 * 리렌더 없이 CSS 변수(--mx, --my, --rx, --ry)만 바꾼다. 스타일은 global.css 의 .bento-card
 *
 * @param as    렌더할 태그 또는 컴포넌트 (Link 등)
 * @param tilt  false 면 글로우만
 */
const BentoCard = forwardRef(({ as: Tag = "div", tilt = true, className = "", children, ...rest }, ref) => {
  const handleMove = useCallback(
    (e) => {
      if (!canHover()) return;
      const el = e.currentTarget;
      const rect = el.getBoundingClientRect();
      const x = (e.clientX - rect.left) / rect.width;
      const y = (e.clientY - rect.top) / rect.height;
      el.style.setProperty("--mx", `${x * 100}%`);
      el.style.setProperty("--my", `${y * 100}%`);
      if (tilt) {
        el.style.setProperty("--rx", `${(0.5 - y) * MAX_TILT}deg`);
        el.style.setProperty("--ry", `${(x - 0.5) * MAX_TILT}deg`);
      }
    },
    [tilt]
  );

  const handleLeave = useCallback((e) => {
    const el = e.currentTarget;
    el.style.setProperty("--rx", "0deg");
    el.style.setProperty("--ry", "0deg");
  }, []);

  return (
    <Tag
      ref={ref}
      className={`bento-card ${className}`.trim()}
      onMouseMove={handleMove}
      onMouseLeave={handleLeave}
      {...rest}
    >
      {children}
    </Tag>
  );
});

BentoCard.displayName = "BentoCard";

export default BentoCard;
