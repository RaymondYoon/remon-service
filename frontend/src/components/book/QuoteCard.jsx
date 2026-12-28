import React, { useEffect, useMemo, useRef, useState } from "react";
import { X, Download, Share2 } from "lucide-react";
import { splitSentences, drawQuoteCard, canvasToBlob, MAX_QUOTE_LENGTH } from "../../utils/quoteCard";
import { coverUrl, COVER_WIDTH } from "../../utils/cover";
import { useToast } from "../../hooks/useToast";
import "./QuoteCard.css";

/**
 * 문장 카드 — 지금 펼친 쪽의 문장을 골라 표지·제목이 들어간 그림으로 저장하거나 공유한다.
 * @param book       { id, title, author, coverImageUrl }
 * @param paragraphs 지금 화면에 보이는 쪽의 문단들
 */
const QuoteCard = ({ book, paragraphs, onClose }) => {
  const sentences = useMemo(() => splitSentences(paragraphs), [paragraphs]);
  const [picked, setPicked] = useState([]);
  const [ready, setReady] = useState(false);
  const canvasRef = useRef(null);
  const showToast = useToast();

  const quote = picked.map((i) => sentences[i]).join(" ");

  useEffect(() => {
    const closeOnEscape = (e) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [onClose]);

  // 고른 문장이 바뀔 때마다 다시 그린다 (늦게 끝난 앞 그림이 덮어쓰지 않게 확인)
  useEffect(() => {
    setReady(false);
    if (!quote || !canvasRef.current) return undefined;
    let stale = false;
    const canvas = document.createElement("canvas");
    drawQuoteCard(canvas, {
      quote,
      title: book.title,
      author: book.author,
      coverSrc: book.coverImageUrl ? coverUrl(book.coverImageUrl, COVER_WIDTH.card) : null,
    }).then(() => {
      if (stale || !canvasRef.current) return;
      const shown = canvasRef.current;
      shown.width = canvas.width;
      shown.height = canvas.height;
      shown.getContext("2d").drawImage(canvas, 0, 0);
      setReady(true);
    });
    return () => { stale = true; };
  }, [quote, book]);

  const toggle = (index) => {
    setPicked((prev) => {
      if (prev.includes(index)) return prev.filter((i) => i !== index);
      const next = [...prev, index].sort((a, b) => a - b);
      const length = next.map((i) => sentences[i]).join(" ").length;
      if (length > MAX_QUOTE_LENGTH) {
        showToast(`카드에는 ${MAX_QUOTE_LENGTH}자까지 담을 수 있어요.`, "error");
        return prev;
      }
      return next;
    });
  };

  const makeFile = async () => {
    let blob = await canvasToBlob(canvasRef.current);
    if (!blob) {
      // 표지 때문에 그림을 꺼낼 수 없는 브라우저 — 표지 없이 다시 그린다
      await drawQuoteCard(canvasRef.current, { quote, title: book.title, author: book.author, coverSrc: null });
      blob = await canvasToBlob(canvasRef.current);
    }
    return blob ? new File([blob], `remon-${book.id}.png`, { type: "image/png" }) : null;
  };

  const handleSave = async () => {
    const file = await makeFile();
    if (!file) { showToast("그림을 만들지 못했어요.", "error"); return; }
    const url = URL.createObjectURL(file);
    const link = document.createElement("a");
    link.href = url;
    link.download = file.name;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    showToast("문장 카드를 저장했어요.", "success");
  };

  const handleShare = async () => {
    const file = await makeFile();
    if (!file) { showToast("그림을 만들지 못했어요.", "error"); return; }
    try {
      await navigator.share({
        files: [file],
        title: book.title,
        text: `「${book.title}」에서`,
      });
    } catch (err) {
      // 사용자가 공유 창을 닫은 것은 오류가 아니다
      if (err?.name !== "AbortError") showToast("공유하지 못했어요. 저장해서 보내 주세요.", "error");
    }
  };

  // 그림 파일 공유를 지원하는 기기(주로 모바일)에서만 공유 버튼을 보인다
  const canShareFiles = (() => {
    try {
      return typeof navigator.canShare === "function"
        && navigator.canShare({ files: [new File([""], "a.png", { type: "image/png" })] });
    } catch {
      return false;
    }
  })();

  return (
    <div className="qc-backdrop" onClick={onClose}>
      <div className="qc-panel" role="dialog" aria-modal="true" aria-labelledby="qc-title" onClick={(e) => e.stopPropagation()}>
        <button type="button" className="qc-close" onClick={onClose} aria-label="닫기"><X size={18} /></button>
        <p className="eyebrow">Quote Card</p>
        <h2 id="qc-title" className="qc-title">마음에 든 문장을 골라 주세요</h2>
        <p className="qc-sub">지금 펼친 쪽의 문장이에요. 여러 문장을 함께 담을 수도 있어요.</p>

        {sentences.length === 0 ? (
          <p className="qc-empty">이 쪽에는 고를 문장이 없어요.</p>
        ) : (
          <ul className="qc-sentences">
            {sentences.map((sentence, i) => (
              <li key={i}>
                <button
                  type="button"
                  className={`qc-sentence${picked.includes(i) ? " qc-sentence--on" : ""}`}
                  aria-pressed={picked.includes(i)}
                  onClick={() => toggle(i)}
                >
                  {sentence}
                </button>
              </li>
            ))}
          </ul>
        )}

        <div className={`qc-preview${quote ? "" : " qc-preview--empty"}`}>
          <canvas ref={canvasRef} className="qc-canvas" aria-label="문장 카드 미리보기" />
          {!quote && <span className="qc-preview-hint">문장을 고르면 카드가 여기에 보여요</span>}
        </div>

        <div className="qc-actions">
          <button type="button" className="btn btn--primary" onClick={handleSave} disabled={!ready}>
            <Download size={16} /> 이미지 저장
          </button>
          {canShareFiles && (
            <button type="button" className="btn btn--secondary" onClick={handleShare} disabled={!ready}>
              <Share2 size={16} /> 공유하기
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

export default QuoteCard;
