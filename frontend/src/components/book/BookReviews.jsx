import React, { useState } from "react";
import { Star, Trash2, MessageSquareText, Flag, CornerDownRight, Pencil } from "lucide-react";
import Avatar from "../Avatar";
import Reveal from "../ui/Reveal";
import EmptyState from "../ui/EmptyState";
import Stars from "./Stars";
import { adminDeleteReview } from "../../api/bookApi";
import { createReview, deleteReview, replyToReview, deleteReviewReply } from "../../api/reviewApi";
import { useToast } from "../../hooks/useToast";
import { getErrorMessage } from "../../api/errors";

/**
 * 독자 리뷰 — 목록 + 작성 폼.
 * 리뷰 목록은 상세 화면의 숫자 카드도 쓰므로 부모가 갖고, 여기서는 onChange 로 바꾼다.
 */
const BookReviews = ({ bookId, reviews, onChange, averageRating, loggedIn, me, admin, isMine, onReport }) => {
  const [myRating, setMyRating] = useState(0);
  const [hoverRating, setHoverRating] = useState(0);
  const [content, setContent] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const showToast = useToast();

  // 작가의 답글 — 지금 답글을 쓰고 있는 리뷰 id 와 내용
  const [replyingTo, setReplyingTo] = useState(null);
  const [replyText, setReplyText] = useState("");
  const [replySaving, setReplySaving] = useState(false);

  const openReply = (review) => {
    setReplyingTo(review.id);
    setReplyText(review.reply || "");
  };

  const handleReplySave = async (reviewId) => {
    if (!replyText.trim()) return;
    setReplySaving(true);
    try {
      const res = await replyToReview(bookId, reviewId, replyText.trim());
      onChange((prev) => prev.map((r) => (r.id === reviewId ? { ...r, reply: res.data.reply, repliedAt: res.data.repliedAt } : r)));
      setReplyingTo(null);
      showToast("답글을 남겼어요.", "success");
    } catch (err) {
      showToast(getErrorMessage(err, "답글을 남기지 못했어요."), "error");
    } finally {
      setReplySaving(false);
    }
  };

  const handleReplyDelete = async (reviewId) => {
    if (!window.confirm("답글을 지울까요?")) return;
    try {
      await deleteReviewReply(bookId, reviewId);
      onChange((prev) => prev.map((r) => (r.id === reviewId ? { ...r, reply: null, repliedAt: null } : r)));
    } catch {
      showToast("답글을 지우지 못했어요.", "error");
    }
  };

  const alreadyReviewed = me && reviews.some((r) => r.userId === me.id);

  const handleSubmit = async () => {
    if (myRating === 0) { setError("별점을 선택해주세요."); return; }
    setSubmitting(true);
    setError("");
    try {
      const res = await createReview(bookId, { rating: myRating, content });
      onChange((prev) => [res.data, ...prev]);
      if (res.data?.lemonRewarded) {
        showToast("리뷰 고마워요! 레몬 1개를 받았어요 🍋", "success");
        // 헤더의 레몬 수를 바로 다시 읽게 한다
        window.dispatchEvent(new Event("remon:lemon-changed"));
      }
      setMyRating(0);
      setContent("");
    } catch (err) {
      setError(getErrorMessage(err, "리뷰 작성에 실패했습니다."));
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (reviewId) => {
    if (!window.confirm("리뷰를 삭제하시겠습니까?")) return;
    const review = reviews.find((r) => r.id === reviewId);
    const isOwnReview = me && review?.userId === me.id;
    try {
      if (!isOwnReview && admin) {
        await adminDeleteReview(reviewId);
      } else {
        await deleteReview(bookId, reviewId);
      }
      onChange((prev) => prev.filter((r) => r.id !== reviewId));
      showToast("리뷰가 삭제되었습니다.", "success");
    } catch {
      showToast("리뷰 삭제에 실패했습니다.", "error");
    }
  };

  return (
    <Reveal as="section" className="bd-reviews" aria-labelledby="review-title">
      <div className="bd-reviews-head">
        <div>
          <p className="eyebrow">Reviews</p>
          <h2 id="review-title" className="section-title">
            독자 리뷰 <span className="bd-review-count">{reviews.length}</span>
          </h2>
        </div>
        {averageRating != null && (
          <div className="bd-review-avg">
            <span className="bd-review-avg-num">{averageRating.toFixed(1)}</span>
            <Stars rating={averageRating} size={16} />
          </div>
        )}
      </div>

      {isMine && <p className="bd-review-note">내가 만든 책에는 리뷰를 남길 수 없어요. 대신 독자의 리뷰에 답글을 달 수 있어요.</p>}

      {loggedIn && !alreadyReviewed && !isMine && (
        <div className="card review-form">
          <div className="review-stars" onMouseLeave={() => setHoverRating(0)}>
            {[1, 2, 3, 4, 5].map((star) => (
              <button
                key={star}
                type="button"
                className={`review-star-btn${star <= (hoverRating || myRating) ? " review-star-btn--on" : ""}`}
                onClick={() => setMyRating(star)}
                onMouseEnter={() => setHoverRating(star)}
                aria-label={`${star}점`}
              >
                <Star size={26} />
              </button>
            ))}
            <span className="review-star-label">{myRating > 0 ? `${myRating}점` : "별점을 골라 주세요"}</span>
          </div>
          <textarea
            className="textarea"
            placeholder="이 책에 대한 감상을 남겨보세요 (선택)"
            value={content}
            onChange={(e) => setContent(e.target.value)}
            rows={3}
          />
          {error && <p className="form-error">{error}</p>}
          <div className="review-form-foot">
            <span className="review-bonus-hint">감상을 10자 이상 쓰면 레몬 1개를 받아요 (하루 한 번)</span>
            <button type="button" className="btn btn--primary" onClick={handleSubmit} disabled={submitting}>
              {submitting ? "작성 중..." : "리뷰 남기기"}
            </button>
          </div>
        </div>
      )}

      {reviews.length === 0 ? (
        <EmptyState icon={MessageSquareText} title="아직 리뷰가 없어요" desc="첫 번째 감상을 남겨 주세요." />
      ) : (
        <ul className="review-list">
          {reviews.map((review, i) => (
            <Reveal as="li" key={review.id} className="card review-item" delay={(i % 4) * 60}>
              <div className="review-item-head">
                <Avatar name={review.avatar} />
                <div className="review-item-who">
                  <span className="review-item-nickname">{review.nickname}</span>
                  <span className="review-item-date">{review.createdAt}</span>
                </div>
                <Stars rating={review.rating} size={13} />
              </div>
              {review.content && <p className="review-item-content">{review.content}</p>}
              {review.reply && replyingTo !== review.id && (
                <div className="review-reply">
                  <p className="review-reply-head">
                    <CornerDownRight size={13} /> 작가의 답글
                    {review.repliedAt && <span className="review-reply-date">{review.repliedAt}</span>}
                  </p>
                  <p className="review-reply-content">{review.reply}</p>
                </div>
              )}
              {isMine && replyingTo === review.id && (
                <div className="review-reply-form">
                  <textarea
                    className="textarea"
                    rows={2}
                    maxLength={500}
                    placeholder="독자에게 답글을 남겨 보세요"
                    aria-label="작가의 답글"
                    value={replyText}
                    onChange={(e) => setReplyText(e.target.value)}
                  />
                  <div className="review-reply-actions">
                    <button type="button" className="btn btn--ghost btn--sm" onClick={() => setReplyingTo(null)}>취소</button>
                    <button
                      type="button"
                      className="btn btn--primary btn--sm"
                      onClick={() => handleReplySave(review.id)}
                      disabled={replySaving || !replyText.trim()}
                    >
                      {replySaving ? "남기는 중..." : "답글 남기기"}
                    </button>
                  </div>
                </div>
              )}
              {isMine && replyingTo !== review.id && (
                <>
                  <button type="button" className="review-delete-btn" onClick={() => openReply(review)}>
                    <Pencil size={13} /> {review.reply ? "답글 고치기" : "답글 달기"}
                  </button>
                  {review.reply && (
                    <button type="button" className="review-delete-btn" onClick={() => handleReplyDelete(review.id)}>
                      <Trash2 size={13} /> 답글 삭제
                    </button>
                  )}
                </>
              )}
              {me && (review.userId === me.id || admin) && (
                <button type="button" className="review-delete-btn" onClick={() => handleDelete(review.id)}>
                  <Trash2 size={13} /> 삭제
                </button>
              )}
              {onReport && (!me || review.userId !== me.id) && (
                <button type="button" className="review-delete-btn" onClick={() => onReport(review)}>
                  <Flag size={13} /> 신고
                </button>
              )}
            </Reveal>
          ))}
        </ul>
      )}
    </Reveal>
  );
};

export default BookReviews;
