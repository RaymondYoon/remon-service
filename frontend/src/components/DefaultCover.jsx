import React from "react";
import "./DefaultCover.css";

// 표지 이미지가 없는 책에 쓰는 기본 표지 — 장르별 색감 + 제목 타이포그래피.
// 부모 요소는 position: relative 여야 한다 (부모를 가득 채움).
export const GENRE_KEYS = {
  SF: "sf",
  판타지: "fantasy",
  로맨스: "romance",
  일상: "daily",
  공포: "horror",
  액션: "action",
  스릴러: "thriller",
  드라마: "drama",
  느와르: "noir",
};

const DefaultCover = ({ title, genre }) => {
  const key = GENRE_KEYS[genre] || "default";
  return (
    <div className={`default-cover default-cover--${key}`} aria-hidden="true">
      <div className="default-cover-frame">
        <span className="default-cover-title">{title}</span>
        <span className="default-cover-mark">🍋 Remon</span>
      </div>
    </div>
  );
};

export default DefaultCover;
