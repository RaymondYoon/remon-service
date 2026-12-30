import React, { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { UserPlus, UserCheck, BookOpen, UserX, Eye, EyeOff } from "lucide-react";
import BookCard from "../components/BookCard";
import { BookGrid, BookGridSkeleton, revealDelay } from "../components/BookList";
import BentoCard from "../components/ui/BentoCard";
import Avatar from "../components/Avatar";
import Reveal from "../components/ui/Reveal";
import EmptyState from "../components/ui/EmptyState";
import { getUserProfile, followUser, unfollowUser } from "../api/followApi";
import { getBooksByAuthor } from "../api/bookApi";
import { getBlockedUsers, blockUser, unblockUser } from "../api/blockApi";
import { getErrorMessage } from "../api/errors";
import { isLoggedIn, getUser } from "../utils/auth";
import { useToast } from "../hooks/useToast";
import "./UserProfilePage.css";

const UserProfilePage = () => {
  const { userId } = useParams();
  const [profile, setProfile] = useState(null);
  const [books, setBooks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [following, setFollowing] = useState(false);
  const [blocked, setBlocked] = useState(false);
  const [blockBusy, setBlockBusy] = useState(false);
  const loggedIn = isLoggedIn();
  const me = getUser();
  const isMe = me && String(me.id) === String(userId);
  const showToast = useToast();

  useEffect(() => {
    setLoading(true);
    Promise.all([getUserProfile(userId), getBooksByAuthor(userId)])
      .then(([profileRes, booksRes]) => {
        setProfile(profileRes.data);
        setFollowing(profileRes.data.following);
        setBooks(booksRes.data);
      })
      .catch(() => setProfile(null))
      .finally(() => setLoading(false));
  }, [userId]);

  // 내가 숨긴 작가인지 — 목록이 짧아서 통째로 받아 확인한다
  useEffect(() => {
    setBlocked(false);
    if (!loggedIn || isMe) return;
    getBlockedUsers()
      .then((res) => setBlocked((res.data || []).some((u) => String(u.userId) === String(userId))))
      .catch(() => {});
  }, [userId, loggedIn, isMe]);

  const handleBlock = async () => {
    if (!blocked && !window.confirm(`${profile.nickname}님의 책과 리뷰를 숨길까요? 홈·둘러보기·피드에서 빠지고, 팔로우도 함께 끊겨요.`)) return;
    setBlockBusy(true);
    try {
      if (blocked) {
        await unblockUser(userId);
        setBlocked(false);
        // 숨긴 동안에는 책 목록이 비어서 왔으므로 다시 받는다
        getBooksByAuthor(userId).then((res) => setBooks(res.data)).catch(() => {});
        showToast("다시 보이게 했어요.", "success");
      } else {
        await blockUser(userId);
        setBlocked(true);
        if (following) {
          setFollowing(false);
          setProfile((prev) => ({ ...prev, followerCount: Math.max(0, prev.followerCount - 1) }));
        }
        showToast("숨겼어요. 마이페이지의 '신고 · 숨김 관리'에서 다시 풀 수 있어요.", "success");
      }
    } catch (err) {
      showToast(getErrorMessage(err, "처리하지 못했습니다."), "error");
    } finally {
      setBlockBusy(false);
    }
  };

  const handleFollow = async () => {
    try {
      if (following) {
        await unfollowUser(userId);
        setFollowing(false);
        setProfile((prev) => ({ ...prev, followerCount: prev.followerCount - 1 }));
      } else {
        await followUser(userId);
        setFollowing(true);
        setProfile((prev) => ({ ...prev, followerCount: prev.followerCount + 1 }));
      }
    } catch {
      showToast("팔로우 처리에 실패했습니다.", "error");
    }
  };

  if (loading) {
    return (
      <div className="page">
        <div className="skeleton profile-skeleton" />
        <BookGridSkeleton count={5} />
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="page">
        <EmptyState icon={UserX} title="사용자를 찾을 수 없어요" />
      </div>
    );
  }

  const stats = [
    // 숨긴 작가의 책은 목록에 오지 않아 권수를 알 수 없다
    ...(blocked ? [] : [{ label: "공개 책", value: books.length }]),
    { label: "팔로워", value: profile.followerCount },
    { label: "팔로잉", value: profile.followingCount },
  ];

  return (
    <div className="page">
      <BentoCard className="profile-hero rise" tilt={false}>
        <Avatar name={profile.avatar} size="xl" />
        <div className="profile-hero-info">
          <p className="eyebrow">Author</p>
          <h1 className="page-title profile-name">{profile.nickname}</h1>
          <dl className="profile-stats">
            {stats.map((s) => (
              <div key={s.label} className="profile-stat">
                <dd>{s.value}</dd>
                <dt>{s.label}</dt>
              </div>
            ))}
          </dl>
        </div>
        {loggedIn && !isMe && (
          <div className="profile-actions">
            {!blocked && (
              <button
                type="button"
                className={`btn ${following ? "btn--secondary" : "btn--primary"}`}
                onClick={handleFollow}
              >
                {following ? <UserCheck size={16} /> : <UserPlus size={16} />}
                {following ? "팔로잉" : "팔로우"}
              </button>
            )}
            <button type="button" className="btn btn--ghost btn--sm" onClick={handleBlock} disabled={blockBusy}>
              {blocked ? <Eye size={15} /> : <EyeOff size={15} />}
              {blocked ? "숨김 해제" : "이 작가 숨기기"}
            </button>
          </div>
        )}
      </BentoCard>

      {blocked && (
        <p className="profile-blocked">
          <EyeOff size={15} aria-hidden="true" /> 숨긴 작가예요. 이 작가의 책은 홈·둘러보기·피드에 나오지 않아요.
        </p>
      )}

      {!blocked && (
      <section className="profile-books">
        <h2 className="section-title profile-books-title">공개한 책</h2>
        {books.length === 0 ? (
          <EmptyState icon={BookOpen} title="아직 공개한 책이 없어요" />
        ) : (
          <BookGrid>
            {books.map((book, i) => (
              <Reveal key={book.id} delay={revealDelay(i)}>
                <BookCard book={book} showAuthor={false} showVisibility />
              </Reveal>
            ))}
          </BookGrid>
        )}
      </section>
      )}
    </div>
  );
};

export default UserProfilePage;
