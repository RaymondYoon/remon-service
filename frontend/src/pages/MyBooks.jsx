import React, { useState, useEffect } from "react";
import { useNavigate, Link } from "react-router-dom";
import { Sparkles, Trash2, PenLine, CloudOff, Lock, BookOpen, Eye, Heart, Star, BookCheck } from "lucide-react";
import BentoCard from "../components/ui/BentoCard";
import { formatCount } from "../utils/format";
import "./MyBooks.css";
import BookCard from "../components/BookCard";
import { BookGrid, BookGridSkeleton, revealDelay } from "../components/BookList";
import PageHeader from "../components/ui/PageHeader";
import Reveal from "../components/ui/Reveal";
import EmptyState from "../components/ui/EmptyState";
import { getMyBooks, deleteMyBook } from "../api/bookApi";
import { useToast } from "../hooks/useToast";

const MyBooks = () => {
  const navigate = useNavigate();
  const showToast = useToast();
  const [books, setBooks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    const fetchBooks = async () => {
      setLoading(true);
      setError(null);
      try {
        const res = await getMyBooks();
        setBooks(res.data ?? []);
      } catch {
        setError("책 목록을 불러오지 못했습니다.");
      } finally {
        setLoading(false);
      }
    };
    fetchBooks();
  }, []);

  const handleDelete = async (book) => {
    if (!window.confirm(`"${book.title}"을(를) 삭제할까요? 되돌릴 수 없습니다.`)) return;
    try {
      await deleteMyBook(book.id);
      setBooks((prev) => prev.filter((b) => b.id !== book.id));
      showToast("책을 삭제했어요.", "success");
    } catch {
      showToast("삭제에 실패했습니다. 다시 시도해주세요.", "error");
    }
  };

  // 내 책 전체의 반응 — 완성된 책만 센다
  const done = books.filter((b) => b.status === "DONE");
  const sum = (key) => done.reduce((total, b) => total + (b[key] || 0), 0);
  const reviewCount = sum("reviewCount");
  const ratingSum = done.reduce((total, b) => total + (b.averageRating || 0) * (b.reviewCount || 0), 0);
  // 완독률 — 읽기 시작한 사람 중 끝까지 읽은 사람 (나 자신은 서버가 빼고 센다)
  const readers = sum("readerCount");
  const finished = sum("finishedCount");
  const percent = (part, whole) => Math.round((part / whole) * 100);
  const stats = [
    { icon: BookOpen, label: "완성한 책", value: formatCount(done.length) },
    { icon: Eye, label: "조회수", value: formatCount(sum("viewCount")) },
    { icon: Heart, label: "좋아요", value: formatCount(sum("likeCount")) },
    { icon: Star, label: "리뷰", value: formatCount(reviewCount), sub: reviewCount > 0 ? `평균 ${(ratingSum / reviewCount).toFixed(1)}점` : "아직 없어요" },
    { icon: BookCheck, label: "완독률", value: readers > 0 ? `${percent(finished, readers)}%` : "-", sub: readers > 0 ? `읽은 ${formatCount(readers)}명 중 ${formatCount(finished)}명` : "아직 읽은 사람이 없어요" },
  ];

  const createButton = (
    <button type="button" className="btn btn--primary" onClick={() => navigate("/generate")}>
      <Sparkles size={16} /> 새 책 만들기
    </button>
  );

  return (
    <div className="page">
      <PageHeader
        eyebrow="My Works"
        title="내가 만든 책"
        sub={books.length > 0 ? `지금까지 ${books.length}권의 이야기를 썼어요` : "AI와 함께 쓴 나의 작품들"}
        actions={books.length > 0 && createButton}
      />

      {!loading && !error && done.length > 0 && (
        <section className="mb-stats" aria-label="내 책 반응">
          {stats.map(({ icon: Icon, label, value, sub }) => (
            <BentoCard key={label} className="mb-stat">
              <span className="mb-stat-label"><Icon size={14} /> {label}</span>
              <span className="mb-stat-num">{value}</span>
              {sub && <span className="mb-stat-sub">{sub}</span>}
            </BentoCard>
          ))}
        </section>
      )}

      {loading ? (
        <BookGridSkeleton count={5} />
      ) : error ? (
        <EmptyState icon={CloudOff} title={error} />
      ) : books.length === 0 ? (
        <EmptyState
          icon={PenLine}
          title="아직 만든 책이 없어요"
          desc="키워드 몇 개만 고르면 Remon AI가 단편소설을 써 줘요."
          action={createButton}
        />
      ) : (
        <BookGrid>
          {books.map((book, i) => (
            <Reveal key={book.id} delay={revealDelay(i)}>
              <BookCard
                book={book}
                showAuthor={false}
                linkState={{ from: "/my-books" }}
                footer={
                  <div className="mb-card-foot">
                  {book.status === "DONE" && book.readerCount > 0 && (
                    <p className="mb-readers">
                      <BookCheck size={13} /> 읽은 사람 {formatCount(book.readerCount)}명 · 완독 {percent(book.finishedCount || 0, book.readerCount)}%
                    </p>
                  )}
                  <div className="mybooks-actions">
                    {book.status === "DONE" && (
                      <Link to={`/book/${book.id}/edit`} className="btn btn--ghost btn--sm">
                        <PenLine size={14} /> 고치기
                      </Link>
                    )}
                    <button
                      type="button"
                      className="btn btn--ghost btn--sm mybooks-delete"
                      onClick={() => handleDelete(book)}
                    >
                      <Trash2 size={14} /> 삭제
                    </button>
                    {book.public === false && !book.adminHidden && (
                      <span className="badge mybooks-private"><Lock size={12} /> 비공개</span>
                    )}
                    {book.adminHidden && (
                      <span className="badge mybooks-private"><Lock size={12} /> 관리자 비공개</span>
                    )}
                  </div>
                  </div>
                }
              />
            </Reveal>
          ))}
        </BookGrid>
      )}
    </div>
  );
};

export default MyBooks;
