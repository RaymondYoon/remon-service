import React, { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, BookOpen, CloudOff, EyeOff, Flag, Heart, RefreshCw, Users } from "lucide-react";
import BentoCard from "../components/ui/BentoCard";
import EmptyState from "../components/ui/EmptyState";
import PageHeader from "../components/ui/PageHeader";
import { getAdminStats, getAdminAudit } from "../api/bookApi";
import { getErrorMessage } from "../api/errors";
import { isAdmin } from "../utils/auth";
import { formatCount } from "../utils/format";
import "./AdminDashboard.css";

const AUDIT_LABEL = {
  LOGIN: "로그인",
  DELETE_BOOK: "책 삭제",
  DELETE_REVIEW: "리뷰 삭제",
  RESOLVE_REPORT: "신고 처리",
  GENERATE_COVER: "표지 생성",
  GENERATE_COVERS: "표지 일괄 생성",
  SUSPEND_USER: "계정 정지",
  UNSUSPEND_USER: "정지 해제",
};

/** 관리자: 서비스 현황 한눈에 보기 */
const AdminDashboard = () => {
  const [stats, setStats] = useState(null);
  const [audit, setAudit] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const admin = isAdmin();

  const load = useCallback(() => {
    setLoading(true);
    setError("");
    getAdminStats()
      .then((res) => setStats(res.data))
      .catch((err) => setError(getErrorMessage(err, "현황을 불러오지 못했습니다.")))
      .finally(() => setLoading(false));
    getAdminAudit()
      .then((res) => setAudit(Array.isArray(res.data) ? res.data : []))
      .catch(() => {});
  }, []);

  useEffect(() => { if (admin) load(); }, [admin, load]);

  if (!admin) {
    return <div className="page"><EmptyState icon={CloudOff} title="관리자만 볼 수 있는 화면이에요." /></div>;
  }

  const cards = stats && [
    { icon: Users, label: "가입자", value: stats.users, sub: `오늘 +${stats.newUsersToday} · 최근 7일 +${stats.newUsersWeek} · 눌러서 목록 보기`, to: "/admin/users" },
    { icon: BookOpen, label: "책", value: stats.books, sub: `오늘 +${stats.booksToday} · 만드는 중 ${stats.generating}` },
    { icon: CloudOff, label: "오늘 생성 실패", value: stats.failedToday, sub: "실패한 책은 레몬이 자동 환불돼요", warn: stats.failedToday > 0 },
    { icon: Flag, label: "처리할 신고", value: stats.openReports, sub: "눌러서 신고 목록 보기", to: "/admin/reports", warn: stats.openReports > 0 },
    { icon: EyeOff, label: "가려진 책", value: stats.hiddenBooks, sub: "신고 3건 이상 — 확인이 필요해요", to: "/admin/reports", warn: stats.hiddenBooks > 0 },
    { icon: Heart, label: "좋아요 · 리뷰", value: stats.likes + stats.reviews, sub: `좋아요 ${stats.likes} · 리뷰 ${stats.reviews}` },
  ];

  return (
    <div className="page ad-page">
      <PageHeader eyebrow="Admin" title="관리자 화면" sub="서비스 현황이에요. '오늘'은 한국 시간 0시부터 셉니다." />

      {loading ? (
        <EmptyState loading title="불러오는 중..." />
      ) : error ? (
        <EmptyState
          icon={CloudOff}
          title={error}
          action={<button type="button" className="btn btn--secondary" onClick={load}>다시 시도</button>}
        />
      ) : (
        <>
          <section className="ad-grid">
            {cards.map(({ icon: Icon, label, value, sub, to, warn }) => {
              const body = (
                <BentoCard className={`ad-card${warn ? " ad-card--warn" : ""}`}>
                  <span className="ad-label"><Icon size={14} /> {label}</span>
                  <span className="ad-num">{formatCount(value)}</span>
                  <span className="ad-sub">{sub}</span>
                </BentoCard>
              );
              return to
                ? <Link key={label} to={to} className="ad-card-link">{body}</Link>
                : <div key={label}>{body}</div>;
            })}
          </section>

          <div className="ad-actions">
            <Link to="/admin/reports" className="btn btn--primary">
              <Flag size={16} /> 신고 목록 <ArrowRight size={16} />
            </Link>
            <button type="button" className="btn btn--secondary" onClick={load}>
              <RefreshCw size={16} /> 새로 고침
            </button>
          </div>

          <section className="ad-audit">
            <h2 className="ad-audit-title">관리자 기록</h2>
            <p className="ad-sub">관리자 계정으로 한 일이에요. 내가 하지 않은 로그인이나 삭제가 보이면 바로 비밀번호를 바꿔 주세요.</p>
            {audit.length === 0 ? (
              <p className="ad-note">아직 기록이 없어요.</p>
            ) : (
              <ul className="ad-audit-list">
                {audit.map((log) => (
                  <li key={log.id} className="ad-audit-item">
                    <span className="badge">{AUDIT_LABEL[log.action] || log.action}</span>
                    <span className="ad-audit-target">{log.target}</span>
                    <span className="ad-audit-time">{log.createdAt}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <p className="ad-note">
            메일 남은 발송량은 여기서 볼 수 없어요(서버의 메일 키는 발송 전용). Brevo 대시보드에서 확인해 주세요.
          </p>
        </>
      )}
    </div>
  );
};

export default AdminDashboard;
