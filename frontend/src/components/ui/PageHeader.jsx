import React from "react";

/**
 * 페이지 상단 제목 영역 — 작은 영문 라벨(eyebrow) + 세리프 제목 + 설명 + 오른쪽 액션.
 */
const PageHeader = ({ eyebrow, title, sub, actions }) => (
  <header className="page-head rise">
    <div>
      {eyebrow && <p className="eyebrow">{eyebrow}</p>}
      <h1 className="page-title">{title}</h1>
      {sub && <p className="page-sub">{sub}</p>}
    </div>
    {actions && <div className="page-head-actions">{actions}</div>}
  </header>
);

export default PageHeader;
