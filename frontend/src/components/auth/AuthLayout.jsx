import React from "react";
import BentoCard from "../ui/BentoCard";
import "./AuthLayout.css";

/**
 * 로그인·회원가입 공통 화면 — 왼쪽 브랜드 카드(데스크톱만) + 오른쪽 폼 카드.
 */
const AuthLayout = ({ eyebrow, title, sub, children, footer }) => (
  <div className="page auth">
    <div className="auth-grid">
      <BentoCard className="auth-brand rise" tilt={false}>
        <span className="auth-brand-mark" aria-hidden="true">🍋</span>
        <p className="auth-brand-quote">
          키워드 네 개가<br />
          한 편의 <em>소설</em>이 되는 곳
        </p>
        <ul className="auth-brand-points">
          <li>하루 두 권, 무료로 만드는 단편소설</li>
          <li>한 글자씩 써지는 모습을 실시간으로</li>
          <li>표지 그림까지 자동으로 완성</li>
        </ul>
        <span className="auth-brand-glyph" aria-hidden="true">R</span>
      </BentoCard>

      <BentoCard className="auth-card rise" tilt={false} style={{ "--rise-delay": "80ms" }}>
        <p className="eyebrow">{eyebrow}</p>
        <h1 className="page-title auth-title">{title}</h1>
        {sub && <p className="page-sub auth-sub">{sub}</p>}
        {children}
        {footer && <p className="auth-footer">{footer}</p>}
      </BentoCard>
    </div>
  </div>
);

export default AuthLayout;
