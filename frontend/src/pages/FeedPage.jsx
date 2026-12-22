import React, { useEffect, useState, useMemo } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Rss, Compass } from "lucide-react";
import BookCard from "../components/BookCard";
import { BookGrid, BookGridSkeleton, revealDelay } from "../components/BookList";
import PageHeader from "../components/ui/PageHeader";
import BentoCard from "../components/ui/BentoCard";
import Avatar from "../components/Avatar";
import Reveal from "../components/ui/Reveal";
import EmptyState from "../components/ui/EmptyState";
import { getFeedBooks } from "../api/bookApi";
import "./FeedPage.css";

const FeedPage = () => {
  const [books, setBooks] = useState([]);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    getFeedBooks()
      .then((res) => setBooks(Array.isArray(res.data) ? res.data : (res.data.content ?? [])))
      .catch(() => setBooks([]))
      .finally(() => setLoading(false));
  }, []);

  // 피드에 책이 있는 작가 목록 (책 수 포함)
  const authors = useMemo(() => {
    const map = new Map();
    books.forEach((book) => {
      if (!book.publishedBy) return;
      const prev = map.get(book.publishedBy);
      map.set(book.publishedBy, {
        id: book.publishedBy,
        nickname: book.authorNickname || book.author || "?",
        avatar: book.authorAvatar,
        count: (prev?.count ?? 0) + 1,
      });
    });
    return Array.from(map.values());
  }, [books]);

  return (
    <div className="page">
      <PageHeader eyebrow="Following" title="피드" sub="내가 팔로우한 작가들의 새 이야기" />

      {loading ? (
        <BookGridSkeleton />
      ) : books.length === 0 ? (
        <EmptyState
          icon={Rss}
          title="아직 팔로우한 작가가 없어요"
          desc="둘러보기에서 마음에 드는 작가를 팔로우하면 새 책이 여기에 모여요."
          action={
            <button type="button" className="btn btn--primary" onClick={() => navigate("/explore")}>
              <Compass size={16} /> 둘러보기
            </button>
          }
        />
      ) : (
        <>
          <BentoCard className="feed-authors rise" tilt={false}>
            <p className="bento-label">팔로잉 작가 {authors.length}</p>
            <div className="feed-author-list">
              {authors.map((author) => (
                <Link to={`/profile/${author.id}`} key={author.id} className="feed-author">
                  <Avatar name={author.avatar} size="lg" />
                  <span className="feed-author-name">{author.nickname}</span>
                  <span className="feed-author-count">책 {author.count}권</span>
                </Link>
              ))}
            </div>
          </BentoCard>

          <BookGrid>
            {books.map((book, i) => (
              <Reveal key={book.id} delay={revealDelay(i)}>
                <BookCard book={book} />
              </Reveal>
            ))}
          </BookGrid>
        </>
      )}
    </div>
  );
};

export default FeedPage;
