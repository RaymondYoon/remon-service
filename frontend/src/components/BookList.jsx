import React from "react";
import { BookOpen, CloudOff } from "lucide-react";
import BookCard from "./BookCard";
import Reveal from "./ui/Reveal";
import EmptyState from "./ui/EmptyState";
import "./BookList.css";

const SkeletonCard = () => (
  <div className="skeleton-card" aria-hidden="true">
    <div className="skeleton skeleton-cover" />
    <div className="skeleton skeleton-line skeleton-title" />
    <div className="skeleton skeleton-line skeleton-author" />
  </div>
);

/** 책 카드 그리드 — 카드는 스크롤에 따라 차례로 떠오른다 */
export const BookGrid = ({ children }) => <div className="booklist-grid">{children}</div>;

export const BookGridSkeleton = ({ count = 10 }) => (
  <div className="booklist-grid" role="status" aria-label="불러오는 중">
    {Array.from({ length: count }).map((_, i) => (
      <SkeletonCard key={i} />
    ))}
  </div>
);

/** 목록 안 순서로 등장 지연을 준다 (한 줄 정도씩만) */
export const revealDelay = (index) => (index % 6) * 60;

const BookList = React.memo(({ books, loading, error, emptyMessage = "책이 없습니다.", libraryIds, renderFooter }) => {
  if (loading) return <BookGridSkeleton />;

  if (error) return <EmptyState icon={CloudOff} title={error} />;

  if (!books || books.length === 0) {
    return <EmptyState icon={BookOpen} title={emptyMessage} />;
  }

  return (
    <BookGrid>
      {books.map((book, i) => (
        <Reveal key={book.id} delay={revealDelay(i)}>
          <BookCard
            book={book}
            isInLibrary={libraryIds?.has(book.id)}
            footer={renderFooter?.(book)}
          />
        </Reveal>
      ))}
    </BookGrid>
  );
});

BookList.displayName = "BookList";

export default BookList;
