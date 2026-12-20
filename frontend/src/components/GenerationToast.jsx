import React from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useBookGeneration } from "../context/BookGenerationContext";
import "./GenerationToast.css";

const GenerationToast = () => {
  const { bookId, status, progress, message, minimized, minimize, restore, dismiss } = useBookGeneration();
  const navigate = useNavigate();
  const { pathname } = useLocation();

  if (!status) return null;
  // 실시간 집필 화면에서는 화면 자체가 진행 상황을 보여주므로 토스트를 띄우지 않는다
  if (pathname.startsWith("/writing/")) return null;

  const pct = Math.round(progress);

  const handleGoToBook = () => {
    navigate(`/book/${bookId}`);
    dismiss();
  };

  const handleClose = () => {
    if (status === "generating") {
      minimize();
    } else {
      dismiss();
    }
  };

  if (minimized) {
    return (
      <button className="gen-toast-bubble" onClick={restore} aria-label="생성 진행 상황 보기" title="클릭하여 진행 상황 보기">
        🍋 {pct}%
      </button>
    );
  }

  return (
    <div className="gen-toast">
      <div className="gen-toast-header">
        <span className="gen-toast-msg">{message}</span>
        <button className="gen-toast-close" onClick={handleClose} aria-label={status === "generating" ? "최소화" : "닫기"}>✕</button>
      </div>

      {status === "generating" && (
        <>
          <div className="gen-toast-bar-wrap">
            <div className="gen-toast-bar-fill" style={{ width: `${pct}%` }} />
          </div>
          <div className="gen-toast-footer">
            <span className="gen-toast-pct">{pct}%</span>
            <button className="gen-toast-link" onClick={() => navigate(`/writing/${bookId}`)}>
              쓰는 모습 보기 →
            </button>
          </div>
        </>
      )}

      {status === "done" && (
        <button className="gen-toast-cta" onClick={handleGoToBook}>
          읽으러 가기 →
        </button>
      )}
    </div>
  );
};

export default GenerationToast;
