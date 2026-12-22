import React, { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { UserPlus, UserCheck, BookOpen, UserX } from "lucide-react";
import BookCard from "../components/BookCard";
import { BookGrid, BookGridSkeleton, revealDelay } from "../components/BookList";
import BentoCard from "../components/ui/BentoCard";
import Avatar from "../components/Avatar";
import Reveal from "../components/ui/Reveal";
import EmptyState from "../components/ui/EmptyState";
import { getUserProfile, getUserPublicBooks, followUser, unfollowUser } from "../api/followApi";
import { isLoggedIn, getUser } from "../utils/auth";
import { useToast } from "../hooks/useToast";
import "./UserProfilePage.css";

const UserProfilePage = () => {
  const { userId } = useParams();
  const [profile, setProfile] = useState(null);
  const [books, setBooks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [following, setFollowing] = useState(false);
  const loggedIn = isLoggedIn();
  const me = getUser();
  const isMe = me && String(me.id) === String(userId);
  const showToast = useToast();

  useEffect(() => {
    setLoading(true);
    Promise.all([getUserProfile(userId), getUserPublicBooks(userId)])
      .then(([profileRes, booksRes]) => {
        setProfile(profileRes.data);
        setFollowing(profileRes.data.following);
        setBooks(booksRes.data);
      })
      .catch(() => setProfile(null))
      .finally(() => setLoading(false));
  }, [userId]);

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
    { label: "공개 책", value: books.length },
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
          <button
            type="button"
            className={`btn ${following ? "btn--secondary" : "btn--primary"} profile-follow`}
            onClick={handleFollow}
          >
            {following ? <UserCheck size={16} /> : <UserPlus size={16} />}
            {following ? "팔로잉" : "팔로우"}
          </button>
        )}
      </BentoCard>

      <section className="profile-books">
        <h2 className="section-title profile-books-title">공개한 책</h2>
        {books.length === 0 ? (
          <EmptyState icon={BookOpen} title="아직 공개한 책이 없어요" />
        ) : (
          <BookGrid>
            {books.map((book, i) => (
              <Reveal key={book.id} delay={revealDelay(i)}>
                <BookCard book={book} showAuthor={false} />
              </Reveal>
            ))}
          </BookGrid>
        )}
      </section>
    </div>
  );
};

export default UserProfilePage;
