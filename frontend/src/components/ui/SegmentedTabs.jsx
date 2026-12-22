import React, { useLayoutEffect, useRef, useState } from "react";

/**
 * 선택된 탭을 pill 인디케이터가 부드럽게 따라가는 세그먼트 탭.
 * @param options  [{ value, label, count?, icon? }]
 * @param value    선택된 값
 * @param onChange (value) => void
 * @param ariaLabel 탭 묶음 이름
 */
const SegmentedTabs = ({ options, value, onChange, ariaLabel, className = "" }) => {
  const wrapRef = useRef(null);
  const itemRefs = useRef({});
  const [indicator, setIndicator] = useState(null);

  useLayoutEffect(() => {
    const measure = () => {
      const el = itemRefs.current[value];
      if (!el) return;
      setIndicator({ x: el.offsetLeft, w: el.offsetWidth });
    };
    measure();
    const wrap = wrapRef.current;
    if (!wrap || typeof ResizeObserver === "undefined") return undefined;
    const ro = new ResizeObserver(measure);
    ro.observe(wrap);
    return () => ro.disconnect();
  }, [value, options]);

  return (
    <div ref={wrapRef} className={`seg ${className}`.trim()} role="tablist" aria-label={ariaLabel}>
      {indicator && (
        <span
          className="seg-indicator"
          style={{ width: indicator.w, transform: `translateX(${indicator.x}px)` }}
          aria-hidden="true"
        />
      )}
      {options.map((opt) => {
        const active = opt.value === value;
        const Icon = opt.icon;
        return (
          <button
            key={opt.value}
            ref={(el) => { itemRefs.current[opt.value] = el; }}
            type="button"
            role="tab"
            aria-selected={active}
            className={`seg-item${active ? " seg-item--active" : ""}`}
            onClick={() => onChange(opt.value)}
          >
            {Icon && <Icon size={15} strokeWidth={2.2} aria-hidden="true" />}
            {opt.label}
            {opt.count != null && <span className="seg-count">{opt.count}</span>}
          </button>
        );
      })}
    </div>
  );
};

export default SegmentedTabs;
