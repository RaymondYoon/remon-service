import React, { createContext, useContext, useState, useRef, useCallback, useEffect } from "react";
import { getBookGenerationStatus } from "../api/bookApi";
import { openGenerationStream } from "../api/bookStream";

const BookGenerationContext = createContext(null);

const POLL_INTERVAL_MS = 2000;
const PROGRESS_TICK_MS = 200;
// 본문 조각은 매우 자주 도착하므로 모아 두었다가 이 간격으로만 화면에 반영한다
const LIVE_TEXT_FLUSH_MS = 80;

const MESSAGES = {
  TEXT: "✍️ 이야기를 쓰고 있어요...",
  REVISE: "📝 이야기를 더 풍성하게 다듬고 있어요...",
  IMAGE: "🎨 표지를 그리고 있어요...",
  DONE: "✨ 이야기가 완성됐어요!",
  FAILED: "❌ 생성에 실패했어요. 사용한 레몬은 돌려드렸어요.",
};

/**
 * 진행 중인 책 생성 1건을 앱 전역에서 추적한다 (페이지를 이동해도 유지).
 *
 * - 완료/실패 판정: 상태 API 폴링이 기준 (스트림이 끊겨도 동작)
 * - 실시간 본문(liveTitle / liveText): SSE 스트림 — 연결되면 써지는 과정을 그대로 보여준다
 */
export const BookGenerationProvider = ({ children }) => {
  const [bookId, setBookId] = useState(null);
  const [status, setStatus] = useState(null); // null | "generating" | "done" | "failed"
  const [step, setStep] = useState("TEXT"); // "TEXT" | "IMAGE"
  const [progress, setProgress] = useState(0);
  const [message, setMessage] = useState("");
  const [minimized, setMinimized] = useState(false);
  const [liveTitle, setLiveTitle] = useState("");
  const [liveText, setLiveText] = useState("");

  const pollRef = useRef(null);
  const progressRef = useRef(null);
  const flushRef = useRef(null);
  const closeStreamRef = useRef(null);
  const stepRef = useRef("TEXT");
  const textBufferRef = useRef("");
  const finishedRef = useRef(false);

  const stopAll = useCallback(() => {
    clearInterval(pollRef.current);
    clearInterval(progressRef.current);
    clearInterval(flushRef.current);
    if (closeStreamRef.current) closeStreamRef.current();
    closeStreamRef.current = null;
  }, []);

  useEffect(() => () => stopAll(), [stopAll]);

  const minimize = useCallback(() => setMinimized(true), []);
  const restore = useCallback(() => setMinimized(false), []);

  const startGeneration = useCallback((newBookId) => {
    stopAll();
    finishedRef.current = false;
    stepRef.current = "TEXT";
    textBufferRef.current = "";

    setBookId(newBookId);
    setStatus("generating");
    setStep("TEXT");
    setProgress(10);
    setMessage(MESSAGES.TEXT);
    setMinimized(false);
    setLiveTitle("");
    setLiveText("");

    const flushText = () => setLiveText(textBufferRef.current);

    // 폴링과 스트림 양쪽에서 같은 신호가 올 수 있으므로 아래 전이들은 모두 여러 번 불려도 안전하다
    // 본문이 짧아 서버가 같은 이야기를 보강해 다시 쓰는 중 — 곧 reset 후 새 본문이 흘러온다 (단계는 TEXT 그대로)
    const enterReviseStep = () => {
      if (stepRef.current === "IMAGE" || finishedRef.current) return;
      setMessage(MESSAGES.REVISE);
    };

    const enterImageStep = () => {
      if (stepRef.current === "IMAGE" || finishedRef.current) return;
      stepRef.current = "IMAGE";
      setStep("IMAGE");
      setProgress((prev) => Math.max(prev, 50));
      setMessage(MESSAGES.IMAGE);
    };

    const finish = (result) => {
      if (finishedRef.current) return;
      finishedRef.current = true;
      stopAll();
      flushText();
      if (result === "done") {
        setProgress(100);
        setMessage(MESSAGES.DONE);
      } else {
        setMessage(MESSAGES.FAILED);
      }
      setStatus(result);
    };

    progressRef.current = setInterval(() => {
      setProgress((prev) => {
        if (stepRef.current === "TEXT" && prev < 50) return Math.min(prev + 0.4, 50);
        if (stepRef.current === "IMAGE" && prev < 90) return Math.min(prev + 0.4, 90);
        return prev;
      });
    }, PROGRESS_TICK_MS);

    pollRef.current = setInterval(async () => {
      try {
        const res = await getBookGenerationStatus(newBookId);
        const { status: s, step: serverStep } = res.data;
        if (s === "DONE") finish("done");
        else if (s === "FAILED") finish("failed");
        else if (serverStep === "IMAGE") enterImageStep();
      } catch {
        // 네트워크 오류는 무시하고 계속 폴링
      }
    }, POLL_INTERVAL_MS);

    flushRef.current = setInterval(() => {
      setLiveText((prev) => (prev === textBufferRef.current ? prev : textBufferRef.current));
    }, LIVE_TEXT_FLUSH_MS);

    closeStreamRef.current = openGenerationStream(newBookId, (event, data) => {
      switch (event) {
        case "snapshot":
          textBufferRef.current = data.content || "";
          setLiveTitle(data.title || "");
          flushText();
          if (data.step === "IMAGE") enterImageStep();
          else if (data.step === "REVISE") enterReviseStep();
          break;
        case "title":
          setLiveTitle(data.title || "");
          break;
        case "delta":
          textBufferRef.current += data.text || "";
          break;
        case "reset":
          textBufferRef.current = "";
          setLiveTitle("");
          flushText();
          break;
        case "step":
          if (data.step === "IMAGE") enterImageStep();
          else if (data.step === "REVISE") enterReviseStep();
          break;
        case "done":
          finish("done");
          break;
        case "failed":
          finish("failed");
          break;
        default:
          break;
      }
    });
  }, [stopAll]);

  const dismiss = useCallback(() => {
    stopAll();
    setBookId(null);
    setStatus(null);
    setStep("TEXT");
    setProgress(0);
    setMessage("");
    setMinimized(false);
    setLiveTitle("");
    setLiveText("");
  }, [stopAll]);

  return (
    <BookGenerationContext.Provider
      value={{
        bookId, status, step, progress, message, minimized, liveTitle, liveText,
        startGeneration, minimize, restore, dismiss,
      }}
    >
      {children}
    </BookGenerationContext.Provider>
  );
};

export const useBookGeneration = () => {
  const ctx = useContext(BookGenerationContext);
  if (!ctx) throw new Error("useBookGeneration must be used within BookGenerationProvider");
  return ctx;
};
