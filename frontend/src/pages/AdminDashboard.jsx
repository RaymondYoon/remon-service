import React, { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, BookOpen, CloudOff, EyeOff, Flag, Heart, Image, PenLine, RefreshCw, Users } from "lucide-react";
import BentoCard from "../components/ui/BentoCard";
import EmptyState from "../components/ui/EmptyState";
import PageHeader from "../components/ui/PageHeader";
import { getAdminStats, getAdminAudit, getAdminAiUsage, getAdminGenerations, getAdminHiddenBooks, adminUnhideBook } from "../api/bookApi";
import { useToast } from "../hooks/useToast";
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
  HIDE_BOOK: "책 비공개",
  UNHIDE_BOOK: "책 다시 공개",
  CHANGE_NICKNAME: "닉네임 변경",
};

const AI_PROVIDERS = [
  { key: "gemini", icon: PenLine, name: "Gemini · 본문", unit: "번", todayLabel: "오늘 호출", href: "https://aistudio.google.com", site: "Google AI Studio" },
  { key: "openai", icon: Image, name: "OpenAI · 표지", unit: "장", todayLabel: "오늘 그린 표지", href: "https://platform.openai.com/usage", site: "OpenAI 사용량 화면" },
];

const usageLine = (period, unit) =>
  `${formatCount(period.calls)}${unit}${period.failures > 0 ? ` (실패 ${formatCount(period.failures)})` : ""} · 토큰 ${formatCount(period.inputTokens + period.outputTokens)}`;

const average = (rows, pick) => rows.reduce((sum, row) => sum + pick(row), 0) / rows.length;

/** 최근 만든 책 위에 보여 주는 한 줄 — 완성된 책만으로 낸 평균 */
const generationSummary = (rows) => {
  const done = rows.filter((row) => row.result === "DONE");
  if (done.length === 0) return "";
  const flagged = done.filter((row) => row.issues.length > 0).length;
  return `완성된 ${done.length}권 평균 — Gemini ${average(done, (row) => row.geminiCalls).toFixed(1)}번 · 본문 ${Math.round(average(done, (row) => row.textSeconds))}초 · ${formatCount(Math.round(average(done, (row) => row.contentLength)))}자 / 점검에서 걸린 책 ${flagged}권`;
};

const generationLine = (row) => {
  const parts = [`Gemini ${row.geminiCalls}번${row.geminiFailures > 0 ? ` (실패 ${row.geminiFailures})` : ""}`];
  parts.push(`토큰 ${formatCount(row.inputTokens + row.outputTokens)}`);
  parts.push(`본문 ${row.textSeconds}초`);
  if (row.result === "DONE") {
    parts.push(row.coverSaved ? `표지 ${row.coverSeconds}초` : "표지 없음");
    parts.push(`${formatCount(row.contentLength)}자`);
  }
  return parts.join(" · ");
};

/** 관리자: 서비스 현황 한눈에 보기 */
const AdminDashboard = () => {
  const [stats, setStats] = useState(null);
  const [audit, setAudit] = useState([]);
  const [aiUsage, setAiUsage] = useState(null);
  const [generations, setGenerations] = useState([]);
  const [hiddenBooks, setHiddenBooks] = useState([]);
  const showToast = useToast();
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
    getAdminAiUsage()
      .then((res) => setAiUsage(res.data))
      .catch(() => setAiUsage(null));
    getAdminGenerations()
      .then((res) => setGenerations(Array.isArray(res.data) ? res.data : []))
      .catch(() => setGenerations([]));
    getAdminHiddenBooks()
      .then((res) => setHiddenBooks(Array.isArray(res.data) ? res.data : []))
      .catch(() => setHiddenBooks([]));
  }, []);

  const unhide = async (row) => {
    if (!window.confirm(`「${row.title}」을(를) 다시 공개할까요?`)) return;
    try {
      await adminUnhideBook(row.id);
      setHiddenBooks((prev) => prev.filter((b) => b.id !== row.id));
      showToast("다시 공개했어요.", "success");
    } catch (err) {
      showToast(getErrorMessage(err, "처리하지 못했습니다."), "error");
    }
  };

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

          {aiUsage && (
            <section className="ad-audit">
              <h2 className="ad-audit-title">AI 사용량</h2>
              <p className="ad-sub">서버가 부른 횟수와 쓴 토큰이에요. 남은 양과 금액은 서버 설정에 넣은 한도·잔액으로 어림한 값이라, 정확한 숫자는 각 회사 화면에서 확인해 주세요.</p>
              <div className="ad-ai-grid">
                {AI_PROVIDERS.map(({ key, icon: Icon, name, unit, todayLabel, href, site }) => {
                  const usage = aiUsage[key];
                  if (!usage) return null;
                  const left = usage.dailyLimit > 0 ? Math.max(0, usage.dailyLimit - usage.today.calls) : null;
                  return (
                    <BentoCard key={key} className={`ad-card${usage.today.failures > 0 ? " ad-card--warn" : ""}`}>
                      <span className="ad-label"><Icon size={14} /> {name}</span>
                      <span className="ad-num">{formatCount(usage.today.calls)}<span className="ad-unit">{todayLabel}</span></span>
                      {left !== null && (
                        <span className="ad-sub">오늘 남은 호출 약 {formatCount(left)} / {formatCount(usage.dailyLimit)}</span>
                      )}
                      {usage.cost && (
                        <span className="ad-sub">
                          이번 달 약 ${usage.cost.monthUsd.toFixed(2)} (장당 ${usage.cost.perCallUsd})
                          {usage.cost.remainingUsd != null &&
                            ` · 남은 크레딧 약 $${usage.cost.remainingUsd.toFixed(2)} (${usage.cost.creditAsOf} 잔액 $${usage.cost.creditUsd} 기준)`}
                        </span>
                      )}
                      <dl className="ad-ai-rows">
                        <div><dt>오늘</dt><dd>{usageLine(usage.today, unit)}</dd></div>
                        <div><dt>최근 7일</dt><dd>{usageLine(usage.week, unit)}</dd></div>
                        <div><dt>이번 달</dt><dd>{usageLine(usage.month, unit)}</dd></div>
                      </dl>
                      {usage.lastError && (
                        <span className="ad-ai-error">마지막 오류 {usage.lastErrorAt} — {usage.lastError}</span>
                      )}
                      <a className="ad-ai-link" href={href} target="_blank" rel="noopener noreferrer">
                        {site}에서 남은 양 보기 <ArrowRight size={13} />
                      </a>
                    </BentoCard>
                  );
                })}
              </div>
            </section>
          )}

          <section className="ad-audit">
            <h2 className="ad-audit-title">최근 만든 책</h2>
            <p className="ad-sub">책 한 권에 AI 를 몇 번 불렀는지, 얼마나 걸렸는지, 그리고 완성된 본문을 자동으로 점검한 결과예요. 점검은 적어 준 주인공 이름·조연이 본문에 나오는지와 분량만 봐요.</p>
            {generations.length === 0 ? (
              <p className="ad-note">아직 기록이 없어요. 이 기능을 넣은 뒤에 만든 책부터 쌓여요.</p>
            ) : (
              <>
                {generationSummary(generations) && <p className="ad-gen-summary">{generationSummary(generations)}</p>}
                <ul className="ad-audit-list">
                  {generations.map((row) => (
                    <li key={`${row.bookId}-${row.createdAt}`} className="ad-audit-item ad-gen-item">
                      <div className="ad-gen-head">
                        {row.result === "DONE"
                          ? <Link to={`/book/${row.bookId}`} className="ad-gen-title">{row.title || `책 #${row.bookId}`}</Link>
                          : <span className="ad-gen-title">{row.title || `책 #${row.bookId}`}</span>}
                        {row.result !== "DONE" && <span className="badge ad-gen-bad">생성 실패</span>}
                        {row.result === "DONE" && row.issues.length === 0 && <span className="badge">점검 통과</span>}
                        <span className="ad-audit-time">{row.createdAt}</span>
                      </div>
                      <span className="ad-gen-meta">{generationLine(row)}</span>
                      {row.issues.map((issue) => (
                        <span key={issue} className="ad-ai-error ad-gen-issue">{issue}</span>
                      ))}
                    </li>
                  ))}
                </ul>
              </>
            )}
          </section>

          <section className="ad-audit">
            <h2 className="ad-audit-title">비공개로 돌린 책</h2>
            <p className="ad-sub">관리자가 비공개로 돌린 책이에요. 작가만 볼 수 있고, 여기서 다시 공개할 수 있어요. 돌리는 건 책 상세의 "관리자: 비공개로 돌리기"에서 해요.</p>
            {hiddenBooks.length === 0 ? (
              <p className="ad-note">비공개로 돌린 책이 없어요.</p>
            ) : (
              <ul className="ad-audit-list">
                {hiddenBooks.map((row) => (
                  <li key={row.id} className="ad-audit-item">
                    <Link to={`/book/${row.id}`} className="ad-gen-title">{row.title || `책 #${row.id}`}</Link>
                    <span className="ad-audit-target">{row.author}</span>
                    <button type="button" className="btn btn--secondary btn--sm ad-hidden-btn" onClick={() => unhide(row)}>
                      다시 공개
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>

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
