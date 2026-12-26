import React, { useEffect, useState } from "react";
import { X } from "lucide-react";
import { reportContent } from "../../api/bookApi";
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
 * @param target  { type: "BOOK" | "REVIEW", id, label } — null 이면 닫힘
 */
const ReportDialog = ({ target, onClose }) => {
  const [reason, setReason] = useState("");
  const [detail, setDetail] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const showToast = useToast();

  useEffect(() => {
    if (!target) return undefined;
    setReason("");
    setDetail("");
    setError("");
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
      onClose();
    } catch (err) {
      setError(getErrorMessage(err, "신고를 보내지 못했습니다. 잠시 후 다시 시도해 주세요."));
    } finally {
      setSending(false);
    }
  };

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
