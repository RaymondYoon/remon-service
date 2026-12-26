import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { CloudOff, EyeOff, Flag } from "lucide-react";
import Avatar from "../components/Avatar";
import EmptyState from "../components/ui/EmptyState";
import PageHeader from "../components/ui/PageHeader";
import { REPORT_REASON_LABEL } from "../components/book/ReportDialog";
import { getMyReports } from "../api/bookApi";
import { getBlockedUsers, unblockUser } from "../api/blockApi";
import { getErrorMessage } from "../api/errors";
import { useToast } from "../hooks/useToast";
import "./SafetyPage.css";

/** 마이페이지 → 신고 · 숨김 관리: 내가 숨긴 작가와 내가 한 신고 */
const SafetyPage = () => {
  const [blocked, setBlocked] = useState([]);
  const [reports, setReports] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState(null);
  const showToast = useToast();

  useEffect(() => {
    Promise.all([getBlockedUsers(), getMyReports()])
      .then(([blockedRes, reportsRes]) => {
        setBlocked(Array.isArray(blockedRes.data) ? blockedRes.data : []);
        setReports(Array.isArray(reportsRes.data) ? reportsRes.data : []);
      })
      .catch((err) => setError(getErrorMessage(err, "불러오지 못했습니다.")))
      .finally(() => setLoading(false));
  }, []);

  const handleUnblock = async (user) => {
    setBusyId(user.userId);
    try {
      await unblockUser(user.userId);
      setBlocked((prev) => prev.filter((u) => u.userId !== user.userId));
      showToast(`${user.nickname}님의 책이 다시 보여요.`, "success");
    } catch (err) {
      showToast(getErrorMessage(err, "해제하지 못했습니다."), "error");
    } finally {
      setBusyId(null);
    }
  };

  if (loading) return <div className="page"><EmptyState loading title="불러오는 중..." /></div>;
  if (error) return <div className="page"><EmptyState icon={CloudOff} title={error} /></div>;

  return (
    <div className="page sf-page">
      <PageHeader eyebrow="My" title="신고 · 숨김 관리" sub="숨긴 작가의 책과 리뷰는 홈·둘러보기·피드에 나오지 않아요." />

      <section className="sf-section">
        <h2 className="section-title sf-title"><EyeOff size={18} /> 숨긴 작가 <span className="sf-count">{blocked.length}</span></h2>
        {blocked.length === 0 ? (
          <p className="sf-empty">숨긴 작가가 없어요. 작가 프로필이나 신고한 뒤에 숨길 수 있어요.</p>
        ) : (
          <ul className="sf-list">
            {blocked.map((u) => (
              <li key={u.userId} className="card sf-item sf-item--row">
                <Link to={`/profile/${u.userId}`} className="sf-user">
                  <Avatar name={u.avatar} />
                  <span className="sf-user-info">
                    <span className="sf-user-name">{u.nickname}</span>
                    <span className="sf-date">{u.blockedAt}에 숨김</span>
                  </span>
                </Link>
                <button
                  type="button"
                  className="btn btn--secondary btn--sm"
                  onClick={() => handleUnblock(u)}
                  disabled={busyId === u.userId}
                >
                  숨김 해제
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="sf-section">
        <h2 className="section-title sf-title"><Flag size={18} /> 내 신고 내역 <span className="sf-count">{reports.length}</span></h2>
        {reports.length === 0 ? (
          <p className="sf-empty">신고한 내용이 없어요.</p>
        ) : (
          <ul className="sf-list">
            {reports.map((r) => (
              <li key={r.id} className="card sf-item">
                <div className="sf-item-head">
                  <span className={`badge${r.status === "OPEN" ? " badge--primary" : ""}`}>
                    {r.status === "OPEN" ? "확인 중" : "처리됨"}
                  </span>
                  <span className="badge">{r.targetType === "REVIEW" ? "리뷰" : "책"}</span>
                  <span className="badge">{REPORT_REASON_LABEL[r.reason] || r.reason}</span>
                  <span className="sf-date sf-date--end">{r.createdAt}</span>
                </div>
                {r.targetTitle ? (
                  <>
                    <Link to={`/book/${r.bookId}`} className="sf-target">「{r.targetTitle}」</Link>
                    <p className="sf-meta">
                      {r.targetType === "REVIEW" ? "리뷰 쓴 사람" : "작가"}: {r.targetAuthor || "알 수 없음"}
                    </p>
                    {r.targetExcerpt && <p className="sf-excerpt">{r.targetExcerpt}</p>}
                  </>
                ) : (
                  <p className="sf-meta">지금은 삭제된 {r.targetType === "REVIEW" ? "리뷰" : "책"}이에요.</p>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
};

export default SafetyPage;
