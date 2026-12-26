import React, { useState, useEffect, useMemo } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { BookOpen, Library, Trash2, BookMarked, BookCheck, Compass, CloudOff, Heart } from "lucide-react";
import BookCard from "../components/BookCard";
import { BookGrid, BookGridSkeleton, revealDelay } from "../components/BookList";
import PageHeader from "../components/ui/PageHeader";
import BentoCard from "../components/ui/BentoCard";
import SegmentedTabs from "../components/ui/SegmentedTabs";
import Reveal from "../components/ui/Reveal";
import EmptyState from "../components/ui/EmptyState";
import { getMyLibrary, getLikedBooks, updateBookStatus, deleteFromLibrary } from "../api/bookApi";
import { getUser } from "../utils/auth";
import "./MyLibrary.css";

const TABS = [
  { key: "ALL",     label: "전체" },
  { key: "READING", label: "읽는 중" },
  { key: "SAVED",   label: "읽고 싶어요" },
  { key: "DONE",    label: "완독" },
  { key: "LIKED",   label: "좋아요" },
];

const STATUS_OPTIONS = [
  { value: "SAVED",   label: "담은 책" },
  { value: "READING", label: "읽는 중" },
  { value: "DONE",    label: "완독" },
];

const MyLibrary = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const user = getUser();

  const [books, setBooks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [activeTab, setActiveTab] = useState("ALL");
  const [statusUpdating, setStatusUpdating] = useState(new Set());
  const [likedBooks, setLikedBooks] = useState([]);

  // 좋아요한 책은 서재와 따로 불러온다 (서재에 담지 않은 책도 있다)
  useEffect(() => {
    getLikedBooks()
      .then((res) => setLikedBooks(Array.isArray(res.data) ? res.data : []))
      .catch(() => {});
  }, []);

  useEffect(() => {
    const fetchLibrary = async () => {
      setLoading(true);
      setError(null);
      try {
        const response = await getMyLibrary();
        const data = response.data;
        const raw = Array.isArray(data) ? data : (data.content ?? []);
        setBooks(raw.map((item) => ({
          id: item.bookId,
          libraryId: item.id,
          title: item.title,
          author: item.author,
          coverImageUrl: item.coverImageUrl,
          genre: item.genre,
          status: item.status,
          lastReadPage: item.lastReadPage ?? 0,
        })));
      } catch {
        setError("서재를 불러오지 못했습니다.");
      } finally {
        setLoading(false);
      }
    };

    fetchLibrary();
  }, []);

  const handleStatusChange = async (bookId, newStatus) => {
    setStatusUpdating((prev) => new Set(prev).add(bookId));
    try {
      await updateBookStatus(bookId, newStatus);
      setBooks((prev) =>
        prev.map((b) => b.id === bookId ? { ...b, status: newStatus } : b)
      );
    } catch {
      // 상태 변경 실패 시 조용히 원상 유지
    } finally {
      setStatusUpdating((prev) => {
        const next = new Set(prev);
        next.delete(bookId);
        return next;
      });
    }
  };

  const handleDelete = async (bookId) => {
    if (!window.confirm("서재에서 삭제할까요?")) return;
    try {
      await deleteFromLibrary(bookId);
      setBooks((prev) => prev.filter((b) => b.id !== bookId));
    } catch {
      // silent fail
    }
  };

  const filteredBooks = useMemo(
    () => activeTab === "ALL" ? books : books.filter((b) => b.status === activeTab),
    [books, activeTab]
  );

  const countOf = (key) => {
    if (key === "LIKED") return likedBooks.length;
    return key === "ALL" ? books.length : books.filter((b) => b.status === key).length;
  };
  const showLiked = activeTab === "LIKED";
  const doneCount = countOf("DONE");
  const donePct = books.length ? Math.round((doneCount / books.length) * 100) : 0;

  const STATS = [
    { key: "ALL", label: "담은 책", icon: Library },
    { key: "READING", label: "읽는 중", icon: BookOpen },
    { key: "DONE", label: "완독", icon: BookCheck },
  ];

  const footer = (book) => (
    <>
      <select
        className="select"
        value={book.status}
        disabled={statusUpdating.has(book.id)}
        onChange={(e) => handleStatusChange(book.id, e.target.value)}
        aria-label={`${book.title} 독서 상태`}
      >
        {STATUS_OPTIONS.map((opt) => (
          <option key={opt.value} value={opt.value}>{opt.label}</option>
        ))}
      </select>
      <button
        type="button"
        className="icon-btn icon-btn--sm"
        onClick={() => handleDelete(book.id)}
        aria-label={`${book.title} 서재에서 삭제`}
        title="서재에서 삭제"
      >
        <Trash2 size={15} />
      </button>
    </>
  );

  return (
    <div className="page">
      <PageHeader
        eyebrow="My Library"
        title={user?.nickname ? `${user.nickname}님의 서재` : "내 서재"}
        sub="담아 둔 책과 읽던 책을 한곳에서"
      />

      <section className="library-stats">
        {STATS.map(({ key, label, icon: Icon }, i) => (
          <BentoCard key={key} className="library-stat rise" style={{ "--rise-delay": `${i * 60}ms` }}>
            <span className="library-stat-label"><Icon size={14} /> {label}</span>
            <span className="library-stat-num">{loading ? "–" : countOf(key)}</span>
          </BentoCard>
        ))}
        <BentoCard className="library-stat library-stat--progress rise" style={{ "--rise-delay": "180ms" }}>
          <span className="library-stat-label"><BookMarked size={14} /> 완독률</span>
          <span className="library-stat-num">{loading ? "–" : `${donePct}%`}</span>
          <span className="library-progress" aria-hidden="true">
            <span className="library-progress-fill" style={{ width: `${donePct}%` }} />
          </span>
        </BentoCard>
      </section>

      <div className="library-toolbar">
        <SegmentedTabs
          ariaLabel="독서 상태"
          value={activeTab}
          onChange={setActiveTab}
          options={TABS.map((t) => ({ value: t.key, label: t.label, count: t.key === "ALL" ? null : countOf(t.key) }))}
        />
      </div>

      {loading ? (
        <BookGridSkeleton count={5} />
      ) : showLiked ? (
        likedBooks.length === 0 ? (
          <EmptyState
            icon={Heart}
            title="아직 좋아요한 책이 없어요"
            desc="책 상세에서 하트를 누르면 여기에 모여요."
          />
        ) : (
          <BookGrid>
            {likedBooks.map((book, i) => (
              <Reveal key={book.id} delay={revealDelay(i)}>
                <BookCard book={book} to={`/book/${book.id}`} />
              </Reveal>
            ))}
          </BookGrid>
        )
      ) : error ? (
        <EmptyState icon={CloudOff} title={error} />
      ) : filteredBooks.length === 0 ? (
        <EmptyState
          icon={Library}
          title={activeTab === "ALL" ? "아직 담은 책이 없어요" : `${TABS.find((t) => t.key === activeTab)?.label} 책이 없어요`}
          desc={activeTab === "ALL" ? "마음에 드는 책을 서재에 담거나 읽기 시작하면 여기에 모여요." : undefined}
          action={activeTab === "ALL" && (
            <button type="button" className="btn btn--primary" onClick={() => navigate("/explore")}>
              <Compass size={16} /> 책 둘러보기
            </button>
          )}
        />
      ) : (
        <BookGrid>
          {filteredBooks.map((book, i) => (
            <Reveal key={book.id} delay={revealDelay(i)}>
              <BookCard
                book={book}
                to={`/book/${book.id}/read`}
                linkState={{ from: location.pathname, lastReadPage: book.lastReadPage }}
                footer={footer(book)}
              />
            </Reveal>
          ))}
        </BookGrid>
      )}
    </div>
  );
};

export default MyLibrary;
