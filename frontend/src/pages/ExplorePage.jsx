import React, { useEffect, useMemo, useState } from "react";
import { UserPlus, UserCheck, Compass } from "lucide-react";
import BookCard from "../components/BookCard";
import { BookGrid, BookGridSkeleton, revealDelay } from "../components/BookList";
import PageHeader from "../components/ui/PageHeader";
import Reveal from "../components/ui/Reveal";
import EmptyState from "../components/ui/EmptyState";
import { getExploreBooks } from "../api/bookApi";
import { followUser, unfollowUser } from "../api/followApi";
import { GENRES } from "../components/generate/generateOptions";
import { isLoggedIn, getUser } from "../utils/auth";
import { useToast } from "../hooks/useToast";

const ALL = "전체";

const ExplorePage = () => {
  const [books, setBooks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [followingMap, setFollowingMap] = useState({});
  const [selectedGenre, setSelectedGenre] = useState(ALL);
  const loggedIn = isLoggedIn();
  const me = getUser();
  const showToast = useToast();

  useEffect(() => {
    getExploreBooks()
      .then((res) => setBooks(res.data))
      .catch(() => setBooks([]))
      .finally(() => setLoading(false));
  }, []);

  const handleFollow = async (book) => {
    const authorId = book.publishedBy;
    if (!authorId) return;
    const isFollowing = followingMap[authorId];
    try {
      if (isFollowing) {
        await unfollowUser(authorId);
        setFollowingMap((prev) => ({ ...prev, [authorId]: false }));
      } else {
        await followUser(authorId);
        setFollowingMap((prev) => ({ ...prev, [authorId]: true }));
      }
    } catch {
      showToast("팔로우 처리에 실패했습니다.", "error");
    }
  };

  const counts = useMemo(() => {
    const map = { [ALL]: books.length };
    books.forEach((b) => { if (b.genre) map[b.genre] = (map[b.genre] || 0) + 1; });
    return map;
  }, [books]);

  const filteredBooks = selectedGenre === ALL ? books : books.filter((b) => b.genre === selectedGenre);

  const followButton = (book) => {
    const isMe = me && book.publishedBy === me.id;
    if (!loggedIn || isMe || !book.publishedBy) return null;
    const following = followingMap[book.publishedBy];
    return (
      <button
        type="button"
        className={`btn btn--sm ${following ? "btn--secondary" : "btn--ghost explore-follow"}`}
        onClick={() => handleFollow(book)}
      >
        {following ? <UserCheck size={14} /> : <UserPlus size={14} />}
        {following ? "팔로잉" : "작가 팔로우"}
      </button>
    );
  };

  return (
    <div className="page">
      <PageHeader eyebrow="Explore" title="둘러보기" sub="모두가 공개한 이야기를 장르별로 찾아보세요" />

      <div className="chip-row chip-row--scroll chip-row--filter" role="group" aria-label="장르 필터">
        {[ALL, ...GENRES].map((g) => (
          <button
            key={g}
            type="button"
            className={`chip${selectedGenre === g ? " chip--active" : ""}`}
            onClick={() => setSelectedGenre(g)}
            aria-pressed={selectedGenre === g}
          >
            {g}
            {counts[g] > 0 && <span className="chip-count">{counts[g]}</span>}
          </button>
        ))}
      </div>

      {loading ? (
        <BookGridSkeleton />
      ) : filteredBooks.length === 0 ? (
        <EmptyState icon={Compass} title="이 장르의 공개된 책이 아직 없어요" desc="다른 장르를 골라 보거나, 직접 첫 책을 만들어 보세요." />
      ) : (
        <BookGrid>
          {filteredBooks.map((book, i) => (
            <Reveal key={book.id} delay={revealDelay(i)}>
              <BookCard book={book} footer={followButton(book)} />
            </Reveal>
          ))}
        </BookGrid>
      )}
    </div>
  );
};

export default ExplorePage;
