import React from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import DefaultCover from "./DefaultCover";
import "./BookCard.css";

const BookCard = React.memo(({ book, isInLibrary }) => {
  const location = useLocation();
  const navigate = useNavigate();

  // 카드 전체가 링크라서 작가 링크를 <a> 로 두면 a 안에 a 가 중첩된다 → span + 직접 이동
  const openAuthor = (e) => {
    e.preventDefault();
    e.stopPropagation();
    navigate(`/profile/${book.publishedBy}`);
  };

  return (
    <Link
      to={`/book/${book.id}`}
      state={{ from: location.pathname }}
      className="book-card"
    >
      <div className="book-cover">
        {book.coverImageUrl ? (
          <img
            src={book.coverImageUrl}
            alt={book.title}
            className="book-cover-img"
            loading="lazy"
            width="160"
            height="190"
          />
        ) : (
          <DefaultCover title={book.title} genre={book.genre} />
        )}
        {book.genre && <span className="book-genre-badge">{book.genre}</span>}
        {isInLibrary && <span className="book-library-badge">✓</span>}
      </div>

      <div className="book-info">
        <h3 className="book-title">{book.title}</h3>
        {book.publishedBy ? (
          <span
            role="link"
            tabIndex={0}
            className="book-author-link"
            onClick={openAuthor}
            onKeyDown={(e) => e.key === "Enter" && openAuthor(e)}
          >
            {book.author}
          </span>
        ) : (
          <p className="book-author">{book.author}</p>
        )}
        {book.averageRating != null && (
          <p className="book-rating">⭐ {book.averageRating.toFixed(1)}</p>
        )}
      </div>
    </Link>
  );
});

export default BookCard;
