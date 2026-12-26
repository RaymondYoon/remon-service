import React, { useState, useEffect } from "react";
import { useNavigate, Link } from "react-router-dom";
import { clearAuth, updateStoredUser, isAdmin } from "../utils/auth";
import { getLemonInfo, updateNickname, updateAvatar, getMe } from "../api/userApi";
import useCurrentUser from "../hooks/useCurrentUser";
import Avatar, { AVATARS, DEFAULT_AVATAR } from "../components/Avatar";
import { deleteAccount } from "../api/bookApi";
import { getFollowers, getFollowing } from "../api/followApi";
import { useToast } from "../hooks/useToast";
import { BookOpen, Library, Rss, Compass, LogOut, X, ChevronRight, Settings, Download, Flag, EyeOff } from "lucide-react";
import LemonTree from "../components/LemonTree";
import BentoCard from "../components/ui/BentoCard";
import SegmentedTabs from "../components/ui/SegmentedTabs";
import { getErrorMessage } from "../api/errors";
import { canPromptInstall, promptInstall, subscribeInstall, isStandalone, isIos } from "../utils/installPrompt";
import "./MyPage.css";

const MyPage = () => {
  const navigate = useNavigate();
  const user = useCurrentUser();
  const [savingAvatar, setSavingAvatar] = useState(false);
  const [lemonInfo, setLemonInfo] = useState({ lemonCount: 0, maxDaily: 3, usedToday: 0 });
  const [loading, setLoading] = useState(true);
  const showToast = useToast();
  // 홈 화면 앱 설치: 브라우저가 설치 가능하다고 알려 왔거나(안드로이드·PC 크롬), 아이폰이면 버튼을 보여 준다
  const [installable, setInstallable] = useState(canPromptInstall());
  useEffect(() => subscribeInstall(() => setInstallable(canPromptInstall())), []);
  const showInstall = !isStandalone() && (installable || isIos());
  const handleInstall = async () => {
    if (installable) {
      if (await promptInstall()) showToast("홈 화면에 Remon 을 추가했어요!", "success");
      return;
    }
    showToast("사파리 아래 공유 버튼 → '홈 화면에 추가'를 누르면 앱처럼 쓸 수 있어요.", "info");
  };
  const [nicknameInput, setNicknameInput] = useState(user?.nickname ?? "");
  const [followers, setFollowers] = useState([]);
  const [following, setFollowing] = useState([]);
  const [followModal, setFollowModal] = useState(false);
  const [followTab, setFollowTab] = useState("followers");

  useEffect(() => {
    getLemonInfo()
      .then((res) => setLemonInfo(res.data))
      .catch(() => {})
      .finally(() => setLoading(false));

    if (user?.email) {
      getMe()
        .then((res) => {
          const userId = res.data?.id;
          if (!userId) return;
          // 다른 기기에서 바꾼 프로필 캐릭터도 여기서 맞춘다
          updateStoredUser({ id: user.id || userId, avatar: res.data.avatar || DEFAULT_AVATAR });
          getFollowers(userId)
            .then((r) => setFollowers(Array.isArray(r.data) ? r.data : []))
            .catch(() => {});
          getFollowing(userId)
            .then((r) => setFollowing(Array.isArray(r.data) ? r.data : []))
            .catch(() => {});
        })
        .catch(() => {});
    }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!followModal) return undefined;
    const onKey = (e) => e.key === "Escape" && setFollowModal(false);
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [followModal]);

  const openModal = (tab) => {
    setFollowTab(tab);
    setFollowModal(true);
  };

  const handleNicknameUpdate = async (e) => {
    e.preventDefault();
    const trimmed = nicknameInput.trim();
    if (!trimmed) return;
    try {
      await updateNickname(trimmed);
      updateStoredUser({ nickname: trimmed });
      showToast("닉네임이 변경되었어요!", "success");
    } catch (e) {
      const msg = getErrorMessage(e, "변경에 실패했습니다.");
      showToast(msg, "error");
    }
  };

  const currentAvatar = user?.avatar || DEFAULT_AVATAR;

  const handleAvatarSelect = async (key) => {
    if (key === currentAvatar || savingAvatar) return;
    setSavingAvatar(true);
    try {
      await updateAvatar(key);
      updateStoredUser({ avatar: key });
      showToast("프로필 캐릭터를 바꿨어요!", "success");
    } catch (e) {
      showToast(getErrorMessage(e, "변경에 실패했습니다."), "error");
    } finally {
      setSavingAvatar(false);
    }
  };

  const handleLogout = () => {
    clearAuth();
    navigate("/login");
  };

  const handleDeleteAccount = async () => {
    if (!window.confirm("정말 탈퇴하시겠어요? 내가 만든 책과 리뷰, 서재, 팔로우까지 모두 삭제되며 되돌릴 수 없습니다.\n(다른 사람이 다음 편을 이어 쓴 책은 '탈퇴한 사용자' 이름으로 남습니다.)")) return;
    try {
      await deleteAccount();
      clearAuth();
      navigate("/login");
    } catch (err) {
      showToast(getErrorMessage(err, "탈퇴에 실패했습니다. 다시 시도해주세요."), "error");
    }
  };

  const QUICK_LINKS = [
    { to: "/my-books", label: "내가 만든 책", icon: BookOpen },
    { to: "/library", label: "내 서재", icon: Library },
    { to: "/feed", label: "피드", icon: Rss },
    { to: "/explore", label: "둘러보기", icon: Compass },
  ];

  const list = followTab === "followers" ? followers : following;

  return (
    <div className="page mypage">
      <section className="mypage-bento">
        {/* 프로필 */}
        <BentoCard className="mp-profile rise" tilt={false}>
          <Avatar name={currentAvatar} size="xl" />
          <div className="mp-profile-info">
            <p className="eyebrow">My Page</p>
            <h1 className="page-title mp-name">{user?.nickname ?? "사용자"}</h1>
            <p className="mp-email">{user?.email ?? ""}</p>
            <div className="mp-follow">
              <button type="button" className="mp-follow-stat" onClick={() => openModal("followers")}>
                <strong>{followers.length}</strong> 팔로워
              </button>
              <button type="button" className="mp-follow-stat" onClick={() => openModal("following")}>
                <strong>{following.length}</strong> 팔로잉
              </button>
              {user?.id && (
                <Link to={`/profile/${user.id}`} className="mp-follow-stat">공개 프로필 보기 <ChevronRight size={14} /></Link>
              )}
            </div>
          </div>
        </BentoCard>

        {/* 레몬트리 */}
        <BentoCard className="mp-lemon rise" style={{ "--rise-delay": "60ms" }}>
          <p className="bento-label">나의 레몬트리</p>
          {loading ? (
            <div className="mp-lemon-loading"><div className="spinner" /></div>
          ) : (
            <>
              <div className="mp-lemon-tree"><LemonTree lemonCount={lemonInfo.lemonCount} /></div>
              <div className="mp-lemon-stats">
                <div><strong>{lemonInfo.unlimited ? "∞" : lemonInfo.lemonCount}</strong><span>남은 레몬</span></div>
                <div><strong>{lemonInfo.usedToday}</strong><span>오늘 사용</span></div>
                <div><strong>{lemonInfo.unlimited ? "∞" : lemonInfo.maxDaily}</strong><span>하루 한도</span></div>
              </div>
              {lemonInfo.lemonCount === 0 && (
                <p className="mp-lemon-empty">오늘 레몬을 모두 썼어요. 자정에 다시 충전돼요.</p>
              )}
            </>
          )}
        </BentoCard>

        {/* 바로가기 */}
        <BentoCard className="mp-links rise" tilt={false} style={{ "--rise-delay": "120ms" }}>
          <p className="bento-label">바로가기</p>
          <nav className="mp-link-list">
            {QUICK_LINKS.map(({ to, label, icon: Icon }) => (
              <Link key={to} to={to} className="mp-link">
                <span className="mp-link-icon"><Icon size={17} /></span>
                {label}
                <ChevronRight size={16} className="mp-link-arrow" />
              </Link>
            ))}
          </nav>
        </BentoCard>

        {/* 계정 설정 */}
        <BentoCard className="mp-account rise" tilt={false} style={{ "--rise-delay": "180ms" }}>
          <p className="bento-label"><Settings size={14} /> 계정 설정</p>
          <div className="mp-avatar">
            <p className="field-label">프로필 캐릭터</p>
            <div className="avatar-picker" role="group" aria-label="프로필 캐릭터 고르기">
              {AVATARS.map((a) => (
                <button
                  key={a.key}
                  type="button"
                  className="avatar-option"
                  aria-pressed={a.key === currentAvatar}
                  disabled={savingAvatar}
                  onClick={() => handleAvatarSelect(a.key)}
                >
                  <Avatar name={a.key} />
                  {a.label}
                </button>
              ))}
            </div>
          </div>
          <form className="mp-nickname" onSubmit={handleNicknameUpdate}>
            <label className="field-label" htmlFor="mp-nickname-input">
              닉네임 변경 <span className="field-hint">주 2회까지</span>
            </label>
            <div className="mp-nickname-row">
              <input
                id="mp-nickname-input"
                className="input"
                type="text"
                value={nicknameInput}
                onChange={(e) => setNicknameInput(e.target.value)}
                maxLength={20}
                placeholder="새 닉네임 입력"
              />
              <button type="submit" className="btn btn--dark">변경</button>
            </div>
          </form>
          <div className="mp-account-actions">
            {isAdmin() && (
              <Link to="/admin/reports" className="btn btn--secondary btn--sm">
                <Flag size={15} /> 신고 목록
              </Link>
            )}
            <Link to="/mypage/safety" className="btn btn--secondary btn--sm">
              <EyeOff size={15} /> 신고 · 숨김 관리
            </Link>
            {showInstall && (
              <button type="button" className="btn btn--secondary btn--sm" onClick={handleInstall}>
                <Download size={15} /> 앱으로 설치
              </button>
            )}
            <button type="button" className="btn btn--secondary btn--sm" onClick={handleLogout}>
              <LogOut size={15} /> 로그아웃
            </button>
            <button type="button" className="btn btn--ghost btn--sm mp-withdraw" onClick={handleDeleteAccount}>
              회원 탈퇴
            </button>
          </div>
        </BentoCard>
      </section>

      {/* 팔로워/팔로잉 모달 */}
      {followModal && (
        <div className="mp-modal-overlay" onClick={() => setFollowModal(false)}>
          <div className="mp-modal" role="dialog" aria-modal="true" aria-label="팔로워와 팔로잉" onClick={(e) => e.stopPropagation()}>
            <div className="mp-modal-head">
              <SegmentedTabs
                ariaLabel="팔로우 목록"
                value={followTab}
                onChange={setFollowTab}
                options={[
                  { value: "followers", label: "팔로워", count: followers.length },
                  { value: "following", label: "팔로잉", count: following.length },
                ]}
              />
              <button type="button" className="icon-btn" onClick={() => setFollowModal(false)} aria-label="닫기">
                <X size={18} />
              </button>
            </div>
            <div className="mp-modal-list">
              {list.length === 0 ? (
                <p className="mp-modal-empty">
                  {followTab === "followers" ? "아직 팔로워가 없어요." : "아직 팔로우한 사람이 없어요."}
                </p>
              ) : (
                list.map((u) => (
                  <Link key={u.userId} to={`/profile/${u.userId}`} className="mp-modal-user" onClick={() => setFollowModal(false)}>
                    <Avatar name={u.avatar} />
                    <span className="mp-modal-nickname">{u.nickname}</span>
                    <ChevronRight size={16} className="mp-link-arrow" />
                  </Link>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default MyPage;
