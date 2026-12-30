import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, Ban, CloudOff, PenLine, RotateCcw, Search, Users } from "lucide-react";
import Avatar from "../components/Avatar";
import EmptyState from "../components/ui/EmptyState";
import PageHeader from "../components/ui/PageHeader";
import { getAdminUsers, suspendUser, unsuspendUser, adminChangeNickname } from "../api/bookApi";
import { useToast } from "../hooks/useToast";
import { getErrorMessage } from "../api/errors";
import { isAdmin } from "../utils/auth";
import "./AdminUsers.css";

/** 관리자: 가입자 목록 (최근 가입한 사람부터) */
const AdminUsers = () => {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [busyId, setBusyId] = useState(null);
  const showToast = useToast();
  const admin = isAdmin();

  const toggleSuspend = async (u) => {
    const message = u.suspended
      ? `${u.nickname || u.email} 계정의 정지를 풀까요?`
      : `${u.nickname || u.email} 계정을 정지할까요?\n로그인이 막히고, 지금 로그인된 기기도 바로 로그아웃돼요. (책과 리뷰는 그대로 남아요)`;
    if (!window.confirm(message)) return;
    setBusyId(u.id);
    try {
      if (u.suspended) await unsuspendUser(u.id); else await suspendUser(u.id);
      setUsers((prev) => prev.map((x) => (x.id === u.id ? { ...x, suspended: !u.suspended } : x)));
      showToast(u.suspended ? "정지를 풀었어요." : "계정을 정지했어요.", "success");
    } catch (err) {
      showToast(getErrorMessage(err, "처리하지 못했습니다."), "error");
    } finally {
      setBusyId(null);
    }
  };

  const changeNickname = async (u) => {
    const input = window.prompt(`${u.nickname || u.email} 의 새 닉네임 (최대 20자)\n이 사람이 쓴 책의 작가 이름도 함께 바뀌어요.`, u.nickname || "");
    if (input == null) return;
    const next = input.trim();
    if (!next || next === u.nickname) return;
    if (next.length > 20) { showToast("닉네임은 최대 20자까지 가능합니다.", "error"); return; }
    setBusyId(u.id);
    try {
      await adminChangeNickname(u.id, next);
      setUsers((prev) => prev.map((x) => (x.id === u.id ? { ...x, nickname: next } : x)));
      showToast("닉네임을 바꿨어요.", "success");
    } catch (err) {
      showToast(getErrorMessage(err, "닉네임을 바꾸지 못했습니다."), "error");
    } finally {
      setBusyId(null);
    }
  };

  // 입력이 멈춘 뒤 0.3초 후에 찾는다
  useEffect(() => {
    if (!admin) return undefined;
    let cancelled = false;
    const timer = setTimeout(() => {
      setLoading(true);
      setError("");
      getAdminUsers(query.trim())
        .then((res) => { if (!cancelled) setUsers(Array.isArray(res.data) ? res.data : []); })
        .catch((err) => { if (!cancelled) setError(getErrorMessage(err, "가입자 목록을 불러오지 못했습니다.")); })
        .finally(() => { if (!cancelled) setLoading(false); });
    }, query ? 300 : 0);
    return () => { cancelled = true; clearTimeout(timer); };
  }, [admin, query]);

  if (!admin) {
    return <div className="page"><EmptyState icon={CloudOff} title="관리자만 볼 수 있는 화면이에요." /></div>;
  }

  return (
    <div className="page au-page">
      <Link to="/admin" className="au-back"><ArrowLeft size={15} /> 관리자 화면</Link>
      <PageHeader eyebrow="Admin" title="가입자" sub="최근에 가입한 사람부터 200명까지 보여요. 이메일이나 닉네임으로 찾을 수 있어요." />

      <div className="au-search">
        <Search size={16} className="au-search-icon" aria-hidden="true" />
        <input
          type="search"
          className="input au-search-input"
          placeholder="이메일 또는 닉네임"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          aria-label="가입자 찾기"
        />
      </div>

      {error ? (
        <EmptyState icon={CloudOff} title={error} />
      ) : loading && users.length === 0 ? (
        <EmptyState loading title="불러오는 중..." />
      ) : users.length === 0 ? (
        <EmptyState icon={Users} title="찾는 가입자가 없어요" />
      ) : (
        <>
          <p className="au-count">{users.length}명{users.length === 200 ? " (최근 200명까지만 표시)" : ""}</p>
          <ul className="au-list">
            {users.map((u) => (
              <li key={u.id} className="au-item">
                <Link to={`/profile/${u.id}`} className="au-user">
                  <Avatar name={u.avatar} />
                  <span className="au-user-info">
                    <span className="au-name">{u.nickname || "(닉네임 없음)"}</span>
                    <span className="au-email">{u.email}</span>
                  </span>
                </Link>
                <span className="au-meta">
                  {u.suspended && <span className="badge au-suspended"><Ban size={12} /> 정지됨</span>}
                  {u.role === "ADMIN" && <span className="badge badge--primary">관리자</span>}
                  <span className={`badge${u.provider === "kakao" ? " badge--lemon" : ""}`}>{u.provider === "kakao" ? "카카오" : "이메일"}</span>
                  <span className="au-books">책 {u.bookCount}</span>
                  <span className="au-date">{u.joinedAt || "-"}</span>
                  <button
                    type="button"
                    className="btn btn--sm btn--secondary"
                    onClick={() => changeNickname(u)}
                    disabled={busyId === u.id}
                  >
                    <PenLine size={14} /> 닉네임
                  </button>
                  {u.role !== "ADMIN" && (
                    <button
                      type="button"
                      className={`btn btn--sm ${u.suspended ? "btn--secondary" : "btn--danger"}`}
                      onClick={() => toggleSuspend(u)}
                      disabled={busyId === u.id}
                    >
                      {u.suspended ? <><RotateCcw size={14} /> 정지 해제</> : <><Ban size={14} /> 정지</>}
                    </button>
                  )}
                </span>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
};

export default AdminUsers;
