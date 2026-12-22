import React, { useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useBookGeneration } from "../context/BookGenerationContext";
import { Minimize2, BookOpen, RotateCcw, ArrowDown } from "lucide-react";
import "./WritingPage.css";

// 사용자가 이만큼(px) 이상 위로 올려 보고 있으면 자동 스크롤을 멈춘다
const STICK_TO_BOTTOM_THRESHOLD = 120;

const stripMarkdown = (text) => text.replace(/\*\*(.+?)\*\*/g, "$1").replace(/\*(.+?)\*/g, "$1");

/**
 * 실시간 집필 화면 — 생성 중인 소설이 써지는 과정을 그대로 보여준다.
 * 진행 상태와 본문은 전역 BookGenerationContext 가 갖고 있어, 이 화면을 떠났다 돌아와도 이어진다.
 */
const WritingPage = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const {
    bookId, status, step, progress, message, liveTitle, liveText, startGeneration, dismiss,
  } = useBookGeneration();

  const bookIdParam = Number(id);
  const isTracking = bookId === bookIdParam;
  const [stickToBottom, setStickToBottom] = useState(true);

  const validId = Number.isInteger(bookIdParam) && bookIdParam > 0;

  const scrollToEnd = (behavior = "auto") =>
    window.scrollTo({ top: document.documentElement.scrollHeight, behavior });

  // 새로고침하거나 주소로 바로 들어온 경우 — 이 책의 진행 상황 추적을 다시 시작한다
  useEffect(() => {
    if (!validId) navigate("/generate", { replace: true });
    else if (!isTracking) startGeneration(bookIdParam);
  }, [validId, isTracking, bookIdParam, startGeneration, navigate]);

  useEffect(() => {
    const onScroll = () => {
      const distance = document.documentElement.scrollHeight - window.innerHeight - window.scrollY;
      setStickToBottom(distance < STICK_TO_BOTTOM_THRESHOLD);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    if (stickToBottom && status === "generating") scrollToEnd();
  }, [liveText, stickToBottom, status]);

  const paragraphs = useMemo(
    () => stripMarkdown(liveText).split(/\n{2,}/).map((p) => p.trim()).filter(Boolean),
    [liveText]
  );

  if (!isTracking) return null;

  const generating = status === "generating";
  const writing = generating && step === "TEXT";
  const pct = Math.round(progress);

  const goRead = () => {
    dismiss();
    navigate(`/book/${bookIdParam}`);
  };

  const retry = () => {
    dismiss();
    navigate("/generate");
  };

  return (
    <div className="writing-container">
      <div className={`writing-status writing-status--${status}`} role="status" aria-live="polite">
        <div className="writing-status-row">
          <span className="writing-status-msg">{message}</span>
          {generating && <span className="writing-status-pct">{pct}%</span>}
        </div>
        {generating && (
          <div className="writing-bar" aria-hidden="true">
            <div className="writing-bar-fill" style={{ width: `${pct}%` }} />
          </div>
        )}
        {generating && (
          <div className="writing-status-foot">
            <p className="writing-status-hint">
              다른 페이지로 이동해도 계속 써져요. 완성되면 알려드릴게요.
            </p>
            {/* 집필 화면을 접고 홈으로 — 진행 상황은 오른쪽 아래 토스트(GenerationToast)가 이어받는다 */}
            <button type="button" className="writing-minimize" onClick={() => navigate("/")}>
              <Minimize2 size={13} /> 간략히 보기
            </button>
          </div>
        )}
        {status === "done" && (
          <button type="button" className="writing-cta" onClick={goRead}><BookOpen size={17} /> 책으로 읽으러 가기</button>
        )}
        {status === "failed" && (
          <button type="button" className="writing-cta writing-cta--retry" onClick={retry}><RotateCcw size={16} /> 다시 만들기</button>
        )}
      </div>

      <article className={`writing-paper${generating || paragraphs.length > 0 ? "" : " writing-paper--empty"}`}>
        {liveTitle ? (
          <h1 className="writing-title">{liveTitle}</h1>
        ) : (
          generating && (
            <p className="writing-thinking">
              이야기를 구상하고 있어요<span className="writing-dots" aria-hidden="true" />
            </p>
          )
        )}

        {paragraphs.map((text, i) => (
          <p key={i} className="writing-para">
            {text}
            {writing && i === paragraphs.length - 1 && <span className="writing-caret" aria-hidden="true" />}
          </p>
        ))}

        {status === "done" && paragraphs.length === 0 && (
          <p className="writing-thinking">이미 완성된 이야기예요. 책으로 읽어보세요.</p>
        )}
        {generating && step === "IMAGE" && (
          <p className="writing-fin">— 끝 —</p>
        )}
      </article>

      {generating && !stickToBottom && paragraphs.length > 0 && (
        <button
          type="button"
          className="writing-follow"
          onClick={() => scrollToEnd("smooth")}
        >
          <ArrowDown size={14} /> 쓰는 곳으로
        </button>
      )}
    </div>
  );
};

export default WritingPage;
