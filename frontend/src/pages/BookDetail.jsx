import React, { useState, useEffect, useMemo } from "react";
import { Link } from "react-router-dom";
import {
  ArrowLeft, BookOpen, Plus, Check, Share2, Star, Clock, Eye, Quote, ChevronDown, Sparkles, Trash2, MessageSquareText, CloudOff, PenLine, CornerDownRight, ArrowRight,
} from "lucide-react";
import DefaultCover from "../components/DefaultCover";
import BentoCard from "../components/ui/BentoCard";
import Avatar from "../components/Avatar";
import Reveal from "../components/ui/Reveal";
import EmptyState from "../components/ui/EmptyState";
import { TONES } from "../components/generate/generateOptions";
import { formatCount, readingMinutes, splitParagraphs } from "../utils/format";
import { useParams, useNavigate, useLocation } from "react-router-dom";
import { getBookById, getSequels, addToLibrary, adminDeleteBook, adminDeleteReview } from "../api/bookApi";
import { getReviews, createReview, deleteReview } from "../api/reviewApi";
import { isLoggedIn, getUser, isAdmin } from "../utils/auth";
import { useToast } from "../hooks/useToast";
import { getErrorMessage } from "../api/errors";
import "./BookDetail.css";

const TONE_LABEL = Object.fromEntries(TONES.map((t) => [t.value, t.label]));
const PREVIEW_COLLAPSED = 2; // 접힌 상태에서 보여줄 문단 수
const PREVIEW_EXPANDED = 6;

const Stars = ({ rating, size = 14 }) => (
  <span className="stars" aria-label={`5점 만점에 ${rating}점`}>
    {[1, 2, 3, 4, 5].map((i) => (
      <Star key={i} size={size} className={i <= Math.round(rating) ? "star star--on" : "star"} aria-hidden="true" />
    ))}
  </span>
);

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
  const [sequels, setSequels] = useState([]);
  const [myRating, setMyRating] = useState(0);
  const [hoverRating, setHoverRating] = useState(0);
  const [reviewContent, setReviewContent] = useState("");
  const [reviewSubmitting, setReviewSubmitting] = useState(false);
  const [reviewError, setReviewError] = useState("");
  const [previewOpen, setPreviewOpen] = useState(false);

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
    setSequels([]);
    getSequels(id)
      .then((res) => setSequels(Array.isArray(res.data) ? res.data : []))
      .catch(() => {});
  }, [id]);

  const alreadyReviewed = me && reviews.some((r) => r.userId === me.id);
  const isMine = Boolean(me?.id) && book?.publishedBy === me.id;
  // 본문이 있는 완성된 책만 이어 쓸 수 있다
  const canContinue = Boolean(book?.content && book?.status === "DONE");

  const paragraphs = useMemo(() => splitParagraphs(book?.content), [book?.content]);
  const minutes = readingMinutes(book?.content);
  const charCount = book?.content ? book.content.replace(/\s+/g, "").length : 0;
  const tones = (book?.tone || "").split(",").map((t) => t.trim()).filter(Boolean);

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
      setReviewError(getErrorMessage(err, "리뷰 작성에 실패했습니다."));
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
      const msg = getErrorMessage(err, "서재 추가에 실패했습니다.");
      setAddMessage(msg);
      setAddSuccess(false);
      showToast(msg, "error");
    } finally {
      setAddLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="page">
        <EmptyState loading title="책을 펼치는 중..." />
      </div>
    );
  }

  if (error || !book) {
    return (
      <div className="page">
        <EmptyState
          icon={CloudOff}
          title={error || "책을 찾을 수 없어요."}
          action={<button type="button" className="btn btn--secondary" onClick={() => navigate(-1)}>돌아가기</button>}
        />
      </div>
    );
  }

  const authorName = book.authorNickname || book.author;
  const readState = { state: { from } };
  const shown = paragraphs.slice(0, previewOpen ? PREVIEW_EXPANDED : PREVIEW_COLLAPSED);

  return (
    <div className="page detail">
      {/* 표지 색이 은은하게 번지는 배경 */}
      {book.coverImageUrl && (
        <div className="detail-ambient" style={{ backgroundImage: `url(${book.coverImageUrl})` }} aria-hidden="true" />
      )}

      <button type="button" className="btn btn--ghost btn--sm detail-back" onClick={() => (from ? navigate(from) : navigate(-1))}>
        <ArrowLeft size={16} /> 뒤로
      </button>

      {fromGenerate && book.status === "DONE" && (
        <div className="detail-generated rise">
          <Sparkles size={18} /> 이야기가 완성됐어요! 지금 바로 읽어보세요.
        </div>
      )}

      <section className="detail-bento">
        {/* 표지 */}
        <div className="bd-cover rise">
          <div className="bd-cover-frame">
            {book.coverImageUrl ? (
              <img src={book.coverImageUrl} alt={`${book.title} 표지`} />
            ) : (
              <DefaultCover title={book.title} genre={book.genre} />
            )}
          </div>
        </div>

        {/* 제목 · 액션 */}
        <BentoCard className="bd-main rise" tilt={false} style={{ "--rise-delay": "60ms" }}>
          <div className="bd-tags">
            {book.genre && <span className="badge badge--primary">{book.genre}</span>}
            {tones.map((t) => <span key={t} className="badge">{TONE_LABEL[t] || t}</span>)}
            {book.aiGenerated && <span className="badge"><Sparkles size={12} /> AI 생성</span>}
          </div>
          <h1 className="bd-title">{book.title}</h1>
          <p className="bd-author">
            {book.publishedBy ? (
              <Link to={`/profile/${book.publishedBy}`} className="bd-author-link">{authorName}</Link>
            ) : authorName}
            {book.publishedDate && <span className="bd-date">{book.publishedDate}</span>}
          </p>

          {book.parentBookId && (
            <Link to={`/book/${book.parentBookId}`} className="bd-parent">
              <CornerDownRight size={14} aria-hidden="true" />
              <span>「{book.parentTitle || "앞 이야기"}」에서 이어지는 이야기</span>
            </Link>
          )}

          {book.keywords && book.keywords.length > 0 && (
            <div className="bd-keywords">
              {(Array.isArray(book.keywords) ? book.keywords : book.keywords.split(","))
                .map((kw, i) => <span key={i} className="detail-keyword">#{kw.trim()}</span>)}
            </div>
          )}

          {book.description && <p className="bd-desc">{book.description}</p>}

          <div className="bd-actions">
            {book.content && (
              <button type="button" className="btn btn--primary btn--lg" onClick={() => navigate(`/book/${id}/read`, readState)}>
                <BookOpen size={18} /> 본문 읽기
              </button>
            )}
            <button
              type="button"
              className={`btn btn--secondary btn--lg${addSuccess ? " bd-added" : ""}`}
              onClick={handleAddToLibrary}
              disabled={addLoading || addSuccess}
            >
              {addSuccess ? <Check size={18} /> : <Plus size={18} />}
              {addLoading ? "담는 중…" : addSuccess ? "서재에 담김" : "서재에 담기"}
            </button>
            <button type="button" className="icon-btn icon-btn--outline bd-share" onClick={handleShare} aria-label="공유하기" title="공유하기">
              <Share2 size={18} />
            </button>
          </div>

          {addMessage && !addSuccess && <p className="form-error bd-add-error">{addMessage}</p>}

          {admin && (
            <button type="button" className="btn btn--danger btn--sm bd-admin" onClick={handleAdminDeleteBook}>
              <Trash2 size={14} /> 관리자: 책 삭제
            </button>
          )}
        </BentoCard>

        {/* 숫자 */}
        <div className="bd-stats rise" style={{ "--rise-delay": "120ms" }}>
          <BentoCard className="bd-stat">
            <span className="bd-stat-label"><Star size={14} /> 평점</span>
            <span className="bd-stat-value">{book.averageRating != null ? book.averageRating.toFixed(1) : "—"}</span>
            <span className="bd-stat-sub">리뷰 {reviews.length}개</span>
          </BentoCard>
          <BentoCard className="bd-stat">
            <span className="bd-stat-label"><Clock size={14} /> 읽는 시간</span>
            <span className="bd-stat-value">{minutes ? `${minutes}분` : "—"}</span>
            <span className="bd-stat-sub">{charCount ? `${charCount.toLocaleString("ko-KR")}자` : "본문 없음"}</span>
          </BentoCard>
          <BentoCard className="bd-stat">
            <span className="bd-stat-label"><Eye size={14} /> 조회수</span>
            <span className="bd-stat-value">{formatCount(book.viewCount)}</span>
            <span className="bd-stat-sub">24시간 1회 집계</span>
          </BentoCard>
        </div>

        {/* 첫 페이지 미리보기 — 펼치면 문단이 더 나온다 */}
        {paragraphs.length > 0 && (
          <Reveal className="bd-preview-wrap">
            <BentoCard className="bd-preview" tilt={false}>
              <p className="bento-label"><Quote size={14} /> 첫 페이지</p>
              <div className={`bd-preview-body${previewOpen ? " bd-preview-body--open" : ""}`}>
                {shown.map((p, i) => <p key={i} className="bd-preview-para">{p}</p>)}
              </div>
              <div className="bd-preview-actions">
                {paragraphs.length > PREVIEW_COLLAPSED && (
                  <button type="button" className="btn btn--ghost btn--sm" onClick={() => setPreviewOpen((v) => !v)} aria-expanded={previewOpen}>
                    {previewOpen ? "접기" : "조금 더 보기"}
                    <ChevronDown size={16} className={`bd-chevron${previewOpen ? " bd-chevron--up" : ""}`} />
                  </button>
                )}
                <button type="button" className="btn btn--dark btn--sm" onClick={() => navigate(`/book/${id}/read`, readState)}>
                  이어서 읽기 <BookOpen size={15} />
                </button>
              </div>
            </BentoCard>
          </Reveal>
        )}

        {/* 작가 */}
        <Reveal className="bd-author-wrap" delay={80}>
          <BentoCard className="bd-author-card">
            <p className="bento-label">작가</p>
            <div className="bd-author-row">
              <Avatar name={book.authorAvatar} size="lg" />
              <div className="bd-author-info">
                <p className="bd-author-name">{authorName}</p>
                <p className="bd-author-desc">{book.aiGenerated ? "Remon AI와 함께 쓴 이야기" : "직접 등록한 책"}</p>
              </div>
            </div>
            {book.publishedBy && (
              <Link to={`/profile/${book.publishedBy}`} className="btn btn--secondary btn--sm bd-author-btn">
                작가의 다른 책 보기
              </Link>
            )}
          </BentoCard>
        </Reveal>
      </section>

      {/* 이어지는 이야기 */}
      {canContinue && (
        <Reveal as="section" className="bd-sequels" aria-labelledby="sequel-title">
          <div className="bd-sequels-head">
            <div>
              <p className="eyebrow">Next Story</p>
              <h2 id="sequel-title" className="section-title">
                이어지는 이야기 {sequels.length > 0 && <span className="bd-review-count">{sequels.length}</span>}
              </h2>
              <p className="bd-sequels-sub">
                {sequels.length > 0
                  ? "이 이야기의 뒤를 누군가 이어 썼어요. 다른 전개가 떠오르면 직접 써 보세요."
                  : "결말 뒤가 궁금한가요? 작가가 아니어도 누구나 다음 이야기를 쓸 수 있어요."}
              </p>
            </div>
            <Link to={`/generate?sequelOf=${id}`} className="btn btn--primary bd-sequel-cta">
              <PenLine size={16} /> 다음 이야기 쓰기
            </Link>
          </div>
          {sequels.length > 0 && (
            <ul className="bd-sequel-list">
              {sequels.map((s) => (
                <li key={s.id}>
                  <Link to={`/book/${s.id}`} className="card bd-sequel-item">
                    <div className="bd-sequel-cover">
                      {s.coverImageUrl
                        ? <img src={s.coverImageUrl} alt="" loading="lazy" />
                        : <DefaultCover title={s.title} genre={s.genre} />}
                    </div>
                    <div className="bd-sequel-info">
                      <span className="bd-sequel-title">{s.title}</span>
                      <span className="bd-sequel-author">
                        <Avatar name={s.authorAvatar} size="xs" /> {s.authorNickname || s.author}
                      </span>
                    </div>
                    <ArrowRight size={16} className="bd-sequel-arrow" aria-hidden="true" />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Reveal>
      )}

      {/* 리뷰 */}
      <Reveal as="section" className="bd-reviews" aria-labelledby="review-title">
        <div className="bd-reviews-head">
          <div>
            <p className="eyebrow">Reviews</p>
            <h2 id="review-title" className="section-title">
              독자 리뷰 <span className="bd-review-count">{reviews.length}</span>
            </h2>
          </div>
          {book.averageRating != null && (
            <div className="bd-review-avg">
              <span className="bd-review-avg-num">{book.averageRating.toFixed(1)}</span>
              <Stars rating={book.averageRating} size={16} />
            </div>
          )}
        </div>

        {isMine && <p className="bd-review-note">내가 만든 책에는 리뷰를 남길 수 없어요.</p>}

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
              value={reviewContent}
              onChange={(e) => setReviewContent(e.target.value)}
              rows={3}
            />
            {reviewError && <p className="form-error">{reviewError}</p>}
            <div className="review-form-foot">
              <button type="button" className="btn btn--primary" onClick={handleSubmitReview} disabled={reviewSubmitting}>
                {reviewSubmitting ? "작성 중..." : "리뷰 남기기"}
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
                {me && (review.userId === me.id || admin) && (
                  <button type="button" className="review-delete-btn" onClick={() => handleDeleteReview(review.id)}>
                    <Trash2 size={13} /> 삭제
                  </button>
                )}
              </Reveal>
            ))}
          </ul>
        )}
      </Reveal>
    </div>
  );
};

export default BookDetail;
