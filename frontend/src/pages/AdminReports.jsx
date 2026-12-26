import React, { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, Check, CloudOff, EyeOff, Flag, ShieldCheck, Trash2 } from "lucide-react";
import EmptyState from "../components/ui/EmptyState";
import PageHeader from "../components/ui/PageHeader";
import { REPORT_REASON_LABEL } from "../components/book/ReportDialog";
import { adminDeleteBook, adminDeleteReview, getReports, resolveReport } from "../api/bookApi";
import { getErrorMessage } from "../api/errors";
import { isAdmin } from "../utils/auth";
import { useToast } from "../hooks/useToast";
import "./AdminReports.css";

/** 관리자: 처리 전 신고 목록 */
const AdminReports = () => {
  const [reports, setReports] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState(null);
  const showToast = useToast();
  const admin = isAdmin();

  const load = useCallback(() => {
    setLoading(true);
    setError("");
    getReports()
      .then((res) => setReports(Array.isArray(res.data) ? res.data : []))
      .catch((err) => setError(getErrorMessage(err, "신고 목록을 불러오지 못했습니다.")))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => { if (admin) load(); }, [admin, load]);

  if (!admin) {
    return <div className="page"><EmptyState icon={CloudOff} title="관리자만 볼 수 있는 화면이에요." /></div>;
  }

  // 같은 대상에 들어온 신고는 한꺼번에 닫히므로 목록에서도 함께 뺀다
  const dropTarget = (report) =>
    setReports((prev) => prev.filter((r) => !(r.targetType === report.targetType && r.targetId === report.targetId)));

  const handleResolve = async (report) => {
    setBusyId(report.id);
    try {
      await resolveReport(report.id);
      dropTarget(report);
      showToast("처리 완료로 표시했어요.", "success");
    } catch (err) {
      showToast(getErrorMessage(err, "처리하지 못했습니다."), "error");
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (report) => {
    const what = report.targetType === "REVIEW" ? "이 리뷰" : "이 책";
    if (!window.confirm(`${what}를 삭제할까요? 되돌릴 수 없어요.`)) return;
    setBusyId(report.id);
    try {
      if (report.targetType === "REVIEW") await adminDeleteReview(report.targetId);
      else await adminDeleteBook(report.targetId);
      await resolveReport(report.id).catch(() => {});
      dropTarget(report);
      showToast("삭제했어요.", "success");
    } catch (err) {
      showToast(getErrorMessage(err, "삭제하지 못했습니다."), "error");
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="page ar-page">
      <Link to="/admin" className="ar-back"><ArrowLeft size={15} /> 관리자 화면</Link>
      <PageHeader eyebrow="Admin" title="신고 목록" sub="아직 처리하지 않은 신고예요. 신고가 3건 쌓인 책은 확인할 때까지 목록에서 가려져요 — 문제 없으면 처리 완료를 눌러 다시 보이게 해 주세요." />

      {loading ? (
        <EmptyState loading title="불러오는 중..." />
      ) : error ? (
        <EmptyState
          icon={CloudOff}
          title={error}
          action={<button type="button" className="btn btn--secondary" onClick={load}>다시 시도</button>}
        />
      ) : reports.length === 0 ? (
        <EmptyState icon={ShieldCheck} title="처리할 신고가 없어요" desc="새 신고가 들어오면 여기에 보여요." />
      ) : (
        <ul className="ar-list">
          {reports.map((r) => (
            <li key={r.id} className="card ar-item">
              <div className="ar-item-head">
                <span className="badge badge--primary"><Flag size={12} /> {REPORT_REASON_LABEL[r.reason] || r.reason}</span>
                <span className="badge">{r.targetType === "REVIEW" ? "리뷰" : "책"}</span>
                {r.reportCount > 1 && <span className="badge">신고 {r.reportCount}건</span>}
                {r.hidden && <span className="badge badge--lemon"><EyeOff size={12} /> 목록에서 가려짐</span>}
                <span className="ar-date">{r.createdAt}</span>
              </div>
              <Link to={`/book/${r.bookId}`} className="ar-target">「{r.targetTitle}」</Link>
              <p className="ar-meta">
                {r.targetType === "REVIEW" ? "리뷰 쓴 사람" : "작가"}: {r.targetAuthor || "알 수 없음"}
                {" · "}신고한 사람: {r.reporterNickname || "알 수 없음"}
              </p>
              {r.targetExcerpt && <p className="ar-excerpt">{r.targetExcerpt}</p>}
              {r.detail && <p className="ar-detail">신고 내용: {r.detail}</p>}
              <div className="ar-actions">
                <button type="button" className="btn btn--danger btn--sm" onClick={() => handleDelete(r)} disabled={busyId === r.id}>
                  <Trash2 size={14} /> {r.targetType === "REVIEW" ? "리뷰 삭제" : "책 삭제"}
                </button>
                <button type="button" className="btn btn--secondary btn--sm" onClick={() => handleResolve(r)} disabled={busyId === r.id}>
                  <Check size={14} /> 문제 없음 · 처리 완료
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};

export default AdminReports;
