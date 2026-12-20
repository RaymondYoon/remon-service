import React, { useState, useEffect } from "react";
import DefaultCover from "../components/DefaultCover";
import { useParams, useNavigate, useLocation } from "react-router-dom";
import { getBookById, addToLibrary, adminDeleteBook, adminDeleteReview } from "../api/bookApi";
import { getReviews, createReview, deleteReview } from "../api/reviewApi";
import { isLoggedIn, getUser, isAdmin } from "../utils/auth";
import { useToast } from "../hooks/useToast";
import "./BookDetail.css";

const renderStars = (rating) => {
  const full = Math.round(rating);
  return "★".repeat(full) + "☆".repeat(5 - full);
};

const BookDetail = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const fromGenerate = location.state?.fromGenerate ?? false;
  const from = location.state?.from ?? null;

  const [book, setBook] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [addLoading, setAddLoading] = useState(false);
  const [addMessage, setAddMessage] = useState("");
  const [addSuccess, setAddSuccess] = useState(false);

  const [reviews, setReviews] = useState([]);
  const [myRating, setMyRating] = useState(0);
  const [hoverRating, setHoverRating] = useState(0);
  const [reviewContent, setReviewContent] = useState("");
  const [reviewSubmitting, setReviewSubmitting] = useState(false);
  const [reviewError, setReviewError] = useState("");

  const loggedIn = isLoggedIn();
  const me = getUser();
  const admin = isAdmin();
  const showToast = useToast();

  useEffect(() => {
    const fetchBook = async () => {
      setLoading(true);
      setError(null);
      try {
        const response = await getBookById(id);
        setBook(response.data);
      } catch {
        setError("책 정보를 불러오지 못했습니다.");
      } finally {
        setLoading(false);
      }
    };
    fetchBook();
  }, [id]);

  useEffect(() => {
    getReviews(id)
      .then((res) => setReviews(res.data))
      .catch(() => {});
  }, [id]);

  const alreadyReviewed = me && reviews.some((r) => r.userId === me.id);

  const handleSubmitReview = async () => {
    if (myRating === 0) { setReviewError("별점을 선택해주세요."); return; }
    setReviewSubmitting(true);
    setReviewError("");
    try {
      const res = await createReview(id, { rating: myRating, content: reviewContent });
      setReviews((prev) => [res.data, ...prev]);
      setMyRating(0);
      setReviewContent("");
    } catch (err) {
      setReviewError(err.response?.data?.message || "리뷰 작성에 실패했습니다.");
    } finally {
      setReviewSubmitting(false);
    }
  };

  const handleDeleteReview = async (reviewId) => {
    if (!window.confirm("리뷰를 삭제하시겠습니까?")) return;
    const review = reviews.find((r) => r.id === reviewId);
    const isOwnReview = me && review?.userId === me.id;
    try {
      if (!isOwnReview && admin) {
        await adminDeleteReview(reviewId);
      } else {
        await deleteReview(id, reviewId);
      }
      setReviews((prev) => prev.filter((r) => r.id !== reviewId));
      showToast("리뷰가 삭제되었습니다.", "success");
    } catch {
      showToast("리뷰 삭제에 실패했습니다.", "error");
    }
  };

  const handleAdminDeleteBook = async () => {
    if (!window.confirm("이 책을 삭제하시겠습니까? 모든 리뷰와 서재 데이터도 삭제됩니다.")) return;
    try {
      await adminDeleteBook(id);
      showToast("책이 삭제되었습니다.", "success");
      navigate("/");
    } catch {
      showToast("책 삭제에 실패했습니다.", "error");
    }
  };

  const handleShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: book.title,
          text: `"${book.title}" - Remon에서 AI가 생성한 단편소설`,
          url: window.location.href,
        });
      } catch {
        // 사용자가 취소한 경우 무시
      }
    } else {
      try {
        await navigator.clipboard.writeText(window.location.href);
        showToast("링크가 복사됐어요!", "success");
      } catch {
        showToast("링크 복사에 실패했습니다.", "error");
      }
    }
  };

  const handleAddToLibrary = async () => {
    if (!isLoggedIn()) {
      navigate("/login");
      return;
    }
    setAddLoading(true);
    setAddMessage("");
    try {
      await addToLibrary(Number(id));
      setAddMessage("내 서재에 추가되었습니다! 📚");
      setAddSuccess(true);
      showToast("내 서재에 추가되었습니다!", "success");
    } catch (err) {
      const msg = err.response?.data?.error || "서재 추가에 실패했습니다.";
      setAddMessage(msg);
      setAddSuccess(false);
      showToast(msg, "error");
    } finally {
      setAddLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="detail-state">
        <div className="detail-spinner" />
        <p>불러오는 중...</p>
      </div>
    );
  }

  if (error || !book) {
    return (
      <div className="detail-state detail-error">
        <p>😥 {error || "책을 찾을 수 없습니다."}</p>
        <button className="detail-back-btn" onClick={() => navigate(-1)}>돌아가기</button>
      </div>
    );
  }

  return (
    <div className="detail-page">
      {/* 블러 배경 — 표지 이미지 기반 */}
      {book.coverImageUrl && (
        <div
          className="detail-blur-bg"
          style={{ backgroundImage: `url(${book.coverImageUrl})` }}
        />
      )}

      <div className="detail-container">
        <button
          className="detail-back-btn"
          onClick={() => from ? navigate(from) : navigate(-1)}
        >
          ← 뒤로
        </button>

        {fromGenerate && book.status === "DONE" && (
          <div className="detail-generated-banner">
            ✨ 이야기가 완성됐어요! 지금 바로 읽어보세요.
          </div>
        )}

        {/* 포스터 섹션 */}
        <div className="detail-poster">
          <div className="detail-cover">
            {book.coverImageUrl ? (
              <img src={book.coverImageUrl} alt={book.title} />
            ) : (
              <DefaultCover title={book.title} genre={book.genre} />
            )}
          </div>

          <div className="detail-poster-info">
            {book.isAiGenerated && (
              <span className="detail-ai-badge">AI 생성</span>
            )}
            <h1 className="detail-title">{book.title}</h1>
            <p className="detail-author">{book.author}</p>

            <div className="detail-badges">
              {book.genre && <span className="genre-pill">{book.genre}</span>}
              {book.averageRating != null && (
                <span className="review-avg">
                  <span className="review-avg-stars">{renderStars(book.averageRating)}</span>
                  {book.averageRating.toFixed(1)}
                </span>
              )}
            </div>

            {book.publishedDate && (
              <p className="detail-meta">{book.publishedDate}</p>
            )}

            {book.keywords && book.keywords.length > 0 && (
              <div className="detail-keywords">
                {(Array.isArray(book.keywords) ? book.keywords : book.keywords.split(","))
                  .map((kw, i) => (
                    <span key={i} className="keyword-tag">#{kw.trim()}</span>
                  ))}
              </div>
            )}

            {book.description && (
              <p className="detail-desc-text">{book.description}</p>
            )}

            {book.content && (
              <div className="book-actions-main">
                <button
                  className="btn-read-primary"
                  onClick={() => navigate(`/book/${id}/read`, { state: { from } })}
                >
                  본문 보기
                </button>
              </div>
            )}
            <div className="book-actions-secondary">
              <button
                className={`btn-icon-circle${addSuccess ? " btn-icon-circle--done" : ""}`}
                onClick={handleAddToLibrary}
                disabled={addLoading || addSuccess}
                title="서재에 담기"
              >
                {addLoading ? "담는 중…" : addSuccess ? "✓ 서재에 담김" : "＋ 서재에 담기"}
              </button>
              <button className="btn-icon-circle" onClick={handleShare} title="공유하기">
                🔗 공유하기
              </button>
            </div>

            {addMessage && (
              <p className={addSuccess ? "detail-add-msg" : "detail-add-msg detail-add-msg--error"}>
                {addMessage}
              </p>
            )}

            {admin && (
              <button className="admin-delete-book-btn" onClick={handleAdminDeleteBook}>
                [관리자] 책 삭제
              </button>
            )}
          </div>
        </div>

        {/* 별점·리뷰 섹션 */}
        <div className="review-section">
          <h2 className="review-section-title">
            리뷰 <span className="review-section-count">{reviews.length}</span>
            {book.averageRating != null && (
              <span className="review-avg">
                <span className="review-avg-stars">{renderStars(book.averageRating)}</span>
                {book.averageRating.toFixed(1)}
              </span>
            )}
          </h2>

          {loggedIn && !alreadyReviewed && (
            <div className="review-form">
              <div className="review-stars">
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    className={`review-star-btn ${star <= (hoverRating || myRating) ? "active" : ""}`}
                    onClick={() => setMyRating(star)}
                    onMouseEnter={() => setHoverRating(star)}
                    onMouseLeave={() => setHoverRating(0)}
                    aria-label={`${star}점`}
                  >
                    ★
                  </button>
                ))}
                {myRating > 0 && <span className="review-star-label">{myRating}점</span>}
              </div>
              <textarea
                className="review-textarea"
                placeholder="이 책에 대한 감상을 남겨보세요 (선택)"
                value={reviewContent}
                onChange={(e) => setReviewContent(e.target.value)}
                rows={3}
              />
              {reviewError && <p className="review-error">{reviewError}</p>}
              <button
                className="review-submit-btn"
                onClick={handleSubmitReview}
                disabled={reviewSubmitting}
              >
                {reviewSubmitting ? "작성 중..." : "리뷰 작성"}
              </button>
            </div>
          )}

          {reviews.length === 0 ? (
            <p className="review-empty">아직 리뷰가 없습니다. 첫 리뷰를 남겨보세요!</p>
          ) : (
            <ul className="review-list">
              {reviews.map((review) => (
                <li key={review.id} className="review-item">
                  <div className="review-item-header">
                    <span className="review-item-nickname">{review.nickname}</span>
                    <span className="review-item-stars">{"★".repeat(review.rating)}{"☆".repeat(5 - review.rating)}</span>
                    <span className="review-item-date">{review.createdAt}</span>
                    {me && (review.userId === me.id || admin) && (
                      <button
                        className="review-delete-btn"
                        onClick={() => handleDeleteReview(review.id)}
                      >
                        삭제
                      </button>
                    )}
                  </div>
                  {review.content && <p className="review-item-content">{review.content}</p>}
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
};

export default BookDetail;
