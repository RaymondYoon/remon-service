import React from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Check, CornerDownRight, Eye, Heart, Lock, Star, Loader, CircleAlert } from "lucide-react";
import DefaultCover from "./DefaultCover";
import { formatCount } from "../utils/format";
import { coverUrl, COVER_WIDTH } from "../utils/cover";
import "./BookCard.css";

const STATUS_LABEL = {
  PENDING: { text: "만드는 중", icon: Loader },
  GENERATING: { text: "만드는 중", icon: Loader },
  FAILED: { text: "생성 실패", icon: CircleAlert },
};

/**
 * 책 카드 — 표지 + 제목 + 작가 + 평점/조회수.
 * @param book        { id, title, author, authorNickname, coverImageUrl, genre, averageRating, viewCount, publishedBy, status }
 * @param isInLibrary 읽기 시작한 책이면 ✓ 배지
 * @param footer      카드 아래 버튼 영역 (팔로우, 삭제 등) — 링크 밖에 렌더된다
 * @param to          링크 주소 (기본: 책 상세)
 * @param linkState   링크 state (기본: { from: 현재 경로 })
 * @param showVisibility 비공개 책이면 "나만 보기" / "관리자 비공개" 표시 (관리자가 보는 작가 프로필)
 */
const BookCard = React.memo(({ book, isInLibrary, footer, to, linkState, showAuthor = true, showVisibility = false }) => {
  const location = useLocation();
  const navigate = useNavigate();
  const status = STATUS_LABEL[book.status];
  const authorName = book.authorNickname || book.author;

  // 카드 전체가 링크라서 작가 링크를 <a> 로 두면 a 안에 a 가 중첩된다 → span + 직접 이동
  const openAuthor = (e) => {
    e.preventDefault();
    e.stopPropagation();
    navigate(`/profile/${book.publishedBy}`);
  };

  return (
    <article className="book-card">
      <Link
        to={to ?? `/book/${book.id}`}
        state={linkState ?? { from: location.pathname }}
        className="book-card-link"
      >
        <div className="book-cover">
          {book.coverImageUrl ? (
            <img
              src={coverUrl(book.coverImageUrl, COVER_WIDTH.card)}
              alt=""
              className="book-cover-img"
              loading="lazy"
              width="200"
              height="300"
            />
          ) : (
            <DefaultCover title={book.title} genre={book.genre} />
          )}
          <span className="book-cover-shine" aria-hidden="true" />
          {book.genre && <span className="book-genre-badge">{book.genre}</span>}
          {isInLibrary && (
            <span className="book-library-badge" title="읽기 시작한 책">
              <Check size={13} strokeWidth={3} />
            </span>
          )}
          {status && (
            <span className={`book-status book-status--${book.status.toLowerCase()}`}>
              <status.icon size={14} /> {status.text}
            </span>
          )}
        </div>

        <div className="book-info">
          <h3 className="book-title">{book.title}</h3>
          {book.parentBookId && (
            <span className="book-sequel" title={book.parentTitle ? `「${book.parentTitle}」에서 이어지는 이야기` : "이어 쓴 이야기"}>
              <CornerDownRight size={12} aria-hidden="true" />
              <span className="book-sequel-text">
                {book.parentTitle ? `「${book.parentTitle}」 다음 이야기` : "이어 쓴 이야기"}
              </span>
            </span>
          )}
          {showVisibility && (book.adminHidden || book.public === false) && (
            <span className="book-hidden-note">
              <Lock size={12} aria-hidden="true" />
              {book.adminHidden ? "관리자 비공개" : "나만 보기"}
            </span>
          )}
          {showAuthor && authorName && (
            book.publishedBy ? (
              <span
                role="link"
                tabIndex={0}
                className="book-author book-author--link"
                onClick={openAuthor}
                onKeyDown={(e) => e.key === "Enter" && openAuthor(e)}
              >
                {authorName}
              </span>
            ) : (
              <span className="book-author">{authorName}</span>
            )
          )}
          {(book.averageRating != null || book.viewCount > 0 || book.likeCount > 0) && (
            <div className="book-meta">
              {book.averageRating != null && (
                <span className="book-meta-item">
                  <Star size={12} className="book-meta-star" /> {book.averageRating.toFixed(1)}
                </span>
              )}
              {book.viewCount > 0 && (
                <span className="book-meta-item">
                  <Eye size={12} /> {formatCount(book.viewCount)}
                </span>
              )}
              {book.likeCount > 0 && (
                <span className="book-meta-item">
                  <Heart size={12} /> {formatCount(book.likeCount)}
                </span>
              )}
            </div>
          )}
        </div>
      </Link>
      {footer && <div className="book-card-footer">{footer}</div>}
    </article>
  );
});

BookCard.displayName = "BookCard";

export default BookCard;
