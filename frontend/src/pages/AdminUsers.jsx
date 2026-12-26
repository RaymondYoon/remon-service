import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, CloudOff, Search, Users } from "lucide-react";
import Avatar from "../components/Avatar";
import EmptyState from "../components/ui/EmptyState";
import PageHeader from "../components/ui/PageHeader";
import { getAdminUsers } from "../api/bookApi";
import { getErrorMessage } from "../api/errors";
import { isAdmin } from "../utils/auth";
import "./AdminUsers.css";

/** 관리자: 가입자 목록 (최근 가입한 사람부터) */
const AdminUsers = () => {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const admin = isAdmin();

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
                  {u.role === "ADMIN" && <span className="badge badge--primary">관리자</span>}
                  <span className={`badge${u.provider === "kakao" ? " badge--lemon" : ""}`}>{u.provider === "kakao" ? "카카오" : "이메일"}</span>
                  <span className="au-books">책 {u.bookCount}</span>
                  <span className="au-date">{u.joinedAt || "-"}</span>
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
