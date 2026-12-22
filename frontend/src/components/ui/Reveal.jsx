import React, { useEffect, useRef } from "react";

// 화면에 들어오면 한 번 떠오르는 리빌 애니메이션 (.reveal → .is-visible, 스타일은 global.css)
// 요소마다 observer 를 만들지 않도록 하나를 공유한다.
let sharedObserver = null;

function getObserver() {
  if (sharedObserver || typeof IntersectionObserver === "undefined") return sharedObserver;
  sharedObserver = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-visible");
          sharedObserver.unobserve(entry.target);
        }
      });
    },
    { rootMargin: "0px 0px -8% 0px", threshold: 0.08 }
  );
  return sharedObserver;
}

/**
 * @param as     렌더할 태그 또는 컴포넌트 (기본 div)
 * @param delay  등장 지연(ms) — 목록에서 순서대로 떠오르게 할 때
 */
const Reveal = ({ as: Tag = "div", delay = 0, className = "", style, children, ...rest }) => {
  const ref = useRef(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const observer = getObserver();
    if (!observer) {
      el.classList.add("is-visible");
      return undefined;
    }
    observer.observe(el);
    return () => observer.unobserve(el);
  }, []);

  return (
    <Tag
      ref={ref}
      className={`reveal ${className}`.trim()}
      style={delay ? { ...style, "--reveal-delay": `${delay}ms` } : style}
      {...rest}
    >
      {children}
    </Tag>
  );
};

export default Reveal;
