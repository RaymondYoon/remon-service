import React, { useEffect, useState } from "react";
import { EyeOff, X } from "lucide-react";
import { reportContent } from "../../api/bookApi";
import { blockUser } from "../../api/blockApi";
import { getUser } from "../../utils/auth";
import { getErrorMessage } from "../../api/errors";
import { useToast } from "../../hooks/useToast";
import "./ReportDialog.css";

/** 신고 사유 — 백엔드 report.ReportReason 과 같은 키 */
export const REPORT_REASONS = [
  { value: "INAPPROPRIATE", label: "부적절한 내용" },
  { value: "HATE", label: "혐오·괴롭힘" },
  { value: "SPAM", label: "도배·광고" },
  { value: "COPYRIGHT", label: "저작권 침해" },
  { value: "OTHER", label: "기타" },
];
export const REPORT_REASON_LABEL = Object.fromEntries(REPORT_REASONS.map((r) => [r.value, r.label]));

const DETAIL_MAX = 500;

/**
 * 책·리뷰 신고 창.
 * 신고가 접수되면, 대상을 쓴 사람(authorId)이 있을 때 "이 작가 숨기기"를 이어서 묻는다.
 * @param target     { type: "BOOK" | "REVIEW", id, label, authorId, authorName } — null 이면 닫힘
 * @param onBlocked  작가를 숨긴 뒤 호출 (userId)
 */
const ReportDialog = ({ target, onClose, onBlocked }) => {
  const [reason, setReason] = useState("");
  const [detail, setDetail] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [reported, setReported] = useState(false); // 접수 완료 → 숨기기 제안 단계
  const showToast = useToast();

  // 창을 새로 열 때만 입력을 비운다 (부모가 다시 그려질 때마다 비우면 접수 뒤 안내가 사라진다)
  useEffect(() => {
    setReason("");
    setDetail("");
    setError("");
    setReported(false);
  }, [target]);

  useEffect(() => {
    if (!target) return undefined;
    const onKey = (e) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [target, onClose]);

  if (!target) return null;

  const submit = async (e) => {
    e.preventDefault();
    if (!reason) { setError("신고 사유를 골라 주세요."); return; }
    setSending(true);
    setError("");
    try {
      await reportContent({ targetType: target.type, targetId: target.id, reason, detail: detail.trim() || null });
      showToast("신고가 접수됐어요. 확인 후 조치할게요.", "success");
      const myId = getUser()?.id;
      if (target.authorId && target.authorId !== myId) setReported(true);
      else onClose();
    } catch (err) {
      setError(getErrorMessage(err, "신고를 보내지 못했습니다. 잠시 후 다시 시도해 주세요."));
    } finally {
      setSending(false);
    }
  };

  const hideAuthor = async () => {
    setSending(true);
    setError("");
    try {
      await blockUser(target.authorId);
      showToast("숨겼어요. 마이페이지의 '신고 · 숨김 관리'에서 다시 풀 수 있어요.", "success");
      onClose();
      onBlocked?.(target.authorId);
    } catch (err) {
      setError(getErrorMessage(err, "숨기지 못했습니다. 잠시 후 다시 시도해 주세요."));
    } finally {
      setSending(false);
    }
  };

  if (reported) {
    const who = target.authorName ? `${target.authorName}님` : "이 작가";
    return (
      <div className="rp-overlay" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
        <div className="rp-dialog" role="dialog" aria-modal="true" aria-labelledby="rp-title">
          <div className="rp-head">
            <h2 id="rp-title" className="rp-title">신고가 접수됐어요</h2>
            <button type="button" className="icon-btn icon-btn--sm" onClick={onClose} aria-label="닫기">
              <X size={18} />
            </button>
          </div>
          <p className="rp-next">
            {who}의 책과 리뷰를 앞으로 보지 않을까요? 숨기면 홈·둘러보기·피드에서 빠져요.
          </p>
          {error && <p className="form-error" role="alert">{error}</p>}
          <div className="rp-actions">
            <button type="button" className="btn btn--secondary" onClick={onClose}>괜찮아요</button>
            <button type="button" className="btn btn--primary" onClick={hideAuthor} disabled={sending}>
              <EyeOff size={16} /> {sending ? "숨기는 중…" : "이 작가 숨기기"}
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="rp-overlay" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <form className="rp-dialog" role="dialog" aria-modal="true" aria-labelledby="rp-title" onSubmit={submit}>
        <div className="rp-head">
          <h2 id="rp-title" className="rp-title">{target.type === "REVIEW" ? "리뷰 신고" : "책 신고"}</h2>
          <button type="button" className="icon-btn icon-btn--sm" onClick={onClose} aria-label="닫기">
            <X size={18} />
          </button>
        </div>
        {target.label && <p className="rp-target">{target.label}</p>}

        <fieldset className="rp-reasons">
          <legend className="field-label">신고 사유</legend>
          {REPORT_REASONS.map((r) => (
            <label key={r.value} className={`rp-reason${reason === r.value ? " rp-reason--on" : ""}`}>
              <input
                type="radio"
                name="report-reason"
                value={r.value}
                checked={reason === r.value}
                onChange={() => setReason(r.value)}
              />
              {r.label}
            </label>
          ))}
        </fieldset>

        <label className="field-label" htmlFor="rp-detail">자세한 설명 (선택)</label>
        <textarea
          id="rp-detail"
          className="textarea"
          rows={3}
          maxLength={DETAIL_MAX}
          value={detail}
          onChange={(e) => setDetail(e.target.value)}
          placeholder="어떤 점이 문제인지 알려 주세요."
        />

        {error && <p className="form-error" role="alert">{error}</p>}

        <div className="rp-actions">
          <button type="button" className="btn btn--secondary" onClick={onClose}>취소</button>
          <button type="submit" className="btn btn--primary" disabled={sending}>
            {sending ? "보내는 중…" : "신고하기"}
          </button>
        </div>
      </form>
    </div>
  );
};

export default ReportDialog;
