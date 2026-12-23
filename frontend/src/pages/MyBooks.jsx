import React, { useState, useEffect } from "react";
import { useNavigate, Link } from "react-router-dom";
import { Sparkles, Trash2, PenLine, CloudOff, Lock } from "lucide-react";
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
                    {book.public === false && (
                      <span className="badge mybooks-private"><Lock size={12} /> 비공개</span>
                    )}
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
