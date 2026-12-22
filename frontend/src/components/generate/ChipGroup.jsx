import React from "react";
import { Check } from "lucide-react";

/**
 * 칩 선택 그룹 (스타일은 global.css 의 .chip).
 * @param options   [{ value, label }]
 * @param isActive  (value) => boolean
 * @param onSelect  (value) => void
 * @param multi     다중 선택 그룹이면 true (선택된 칩에 체크 표시)
 */
const ChipGroup = ({ options, isActive, onSelect, multi = false }) => (
  <div className="chip-row" role="group">
    {options.map((opt) => {
      const active = isActive(opt.value);
      return (
        <button
          key={opt.value}
          type="button"
          className={`chip${active ? " chip--active" : ""}`}
          onClick={() => onSelect(opt.value)}
          aria-pressed={active}
        >
          {multi && active && <Check size={14} strokeWidth={2.6} aria-hidden="true" />}
          {opt.label}
        </button>
      );
    })}
  </div>
);

export default ChipGroup;
