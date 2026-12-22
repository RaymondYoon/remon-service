import React from "react";
import LemonTree from "../LemonTree";

// 생성 페이지 레몬트리 + 보유/사용 현황
const LemonPanel = ({ lemonInfo }) => (
  <div className="card generate-lemon-panel">
    <LemonTree lemonCount={lemonInfo.lemonCount} />
    <div className="generate-lemon-info">
      {lemonInfo.lemonCount > 0 ? (
        <>
          <p className="generate-lemon-count">
            <span aria-hidden="true">🍋</span> <strong>{lemonInfo.lemonCount}</strong>개 남았어요
          </p>
          <p className="generate-lemon-used">오늘 {lemonInfo.usedToday}/{lemonInfo.maxDaily}회 사용</p>
        </>
      ) : (
        <>
          <p className="generate-lemon-count">오늘 레몬이 없어요</p>
          <p className="generate-lemon-used">자정에 다시 충전돼요</p>
        </>
      )}
    </div>
  </div>
);

export default LemonPanel;
