import React, { useState, useEffect, useMemo } from "react";
import { Link } from "react-router-dom";
import {
  ArrowLeft, BookOpen, Plus, Check, Share2, Star, Clock, Eye, Quote, ChevronDown, Sparkles, Trash2, CloudOff, PenLine, CornerDownRight, Lock, Flag, Heart,
} from "lucide-react";
import DefaultCover from "../components/DefaultCover";
import BentoCard from "../components/ui/BentoCard";
import Avatar from "../components/Avatar";
import Reveal from "../components/ui/Reveal";
import EmptyState from "../components/ui/EmptyState";
import { TONES } from "../components/generate/generateOptions";
import { formatCount, readingMinutes, splitParagraphs } from "../utils/format";
import { coverUrl, COVER_WIDTH } from "../utils/cover";
import { useParams, useNavigate, useLocation } from "react-router-dom";
import BookSeries from "../components/book/BookSeries";
import BookSequels from "../components/book/BookSequels";
import BookRecommendations from "../components/book/BookRecommendations";
import BookReviews from "../components/book/BookReviews";
import LikeButton from "../components/book/LikeButton";
import ReportDialog from "../components/book/ReportDialog";
import { getBookById, getSequels, getSeries, getRecommendations, addToLibrary, adminDeleteBook, adminHideBook, adminUnhideBook } from "../api/bookApi";
import { getReviews } from "../api/reviewApi";
import { isLoggedIn, getUser, isAdmin } from "../utils/auth";
import { useToast } from "../hooks/useToast";
import { getErrorMessage } from "../api/errors";
import "./BookDetail.css";

const TONE_LABEL = Object.fromEntries(TONES.map((t) => [t.value, t.label]));
const PREVIEW_COLLAPSED = 2; // 접힌 상태에서 보여줄 문단 수
const PREVIEW_EXPANDED = 6;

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
  const [recommendations, setRecommendations] = useState([]);
  const [series, setSeries] = useState([]);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [reportTarget, setReportTarget] = useState(null); // { type, id, label } — 신고 창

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
    setRecommendations([]);
    getRecommendations(id)
      .then((res) => setRecommendations(Array.isArray(res.data) ? res.data : []))
      .catch(() => {});
    setSequels([]);
    getSequels(id)
      .then((res) => setSequels(Array.isArray(res.data) ? res.data : []))
      .catch(() => {});
    setSeries([]);
    getSeries(id)
      .then((res) => setSeries(Array.isArray(res.data) ? res.data : []))
      .catch(() => {});
  }, [id]);

  const isMine = Boolean(me?.id) && book?.publishedBy === me.id;
  // 본문이 있는 완성된 책만 이어 쓸 수 있다
  const canContinue = Boolean(book?.content && book?.status === "DONE");

  const paragraphs = useMemo(() => splitParagraphs(book?.content), [book?.content]);
  const minutes = readingMinutes(book?.content);
  const charCount = book?.content ? book.content.replace(/\s+/g, "").length : 0;
  const tones = (book?.tone || "").split(",").map((t) => t.trim()).filter(Boolean);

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

  // 관리자: 비공개로 돌리기 / 다시 공개 — 돌린 뒤에도 관리자는 이 화면을 볼 수 있다
  const handleAdminToggleHidden = async () => {
    const hidden = book.adminHidden;
    const message = hidden
      ? "이 책을 다시 공개할까요?"
      : "이 책을 비공개로 돌릴까요?\n작가만 볼 수 있게 되고, 작가가 공개로 바꿔도 풀리지 않아요. 관리자 화면에서 다시 공개할 수 있어요.";
    if (!window.confirm(message)) return;
    try {
      if (hidden) {
        await adminUnhideBook(id);
        setBook((prev) => ({ ...prev, adminHidden: false }));
        showToast("다시 공개했어요.", "success");
      } else {
        await adminHideBook(id);
        showToast("비공개로 돌렸어요.", "success");
        setBook((prev) => ({ ...prev, adminHidden: true }));
      }
    } catch {
      showToast("처리하지 못했습니다.", "error");
    }
  };

  const openReport = (target) => {
    if (!isLoggedIn()) { navigate("/login"); return; }
    setReportTarget(target);
  };

  // 신고한 뒤 그 작가를 숨겼을 때 — 이 책의 작가면 홈으로, 리뷰 쓴 사람이면 그 사람 리뷰만 뺀다
  const handleBlocked = (userId) => {
    if (book?.publishedBy === userId) {
      navigate("/");
      return;
    }
    setReviews((prev) => prev.filter((r) => r.userId !== userId));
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
  // 만든 책의 소개는 "키워드: a, b" 꼴 — 키워드마다 눌러서 같은 키워드의 책을 찾을 수 있게 한다
  const descKeywords = /^키워드:/.test(book.description || "")
    ? book.description.replace(/^키워드:\s*/, "").split(",").map((kw) => kw.trim()).filter(Boolean)
    : null;
  const shown = paragraphs.slice(0, previewOpen ? PREVIEW_EXPANDED : PREVIEW_COLLAPSED);

  return (
    <div className="page detail">
      {/* 표지 색이 은은하게 번지는 배경 */}
      {book.coverImageUrl && (
        <div className="detail-ambient" style={{ backgroundImage: `url(${coverUrl(book.coverImageUrl, COVER_WIDTH.ambient)})` }} aria-hidden="true" />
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
              <img src={coverUrl(book.coverImageUrl, COVER_WIDTH.detail)} alt={`${book.title} 표지`} />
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
            {book.public === false && <span className="badge"><Lock size={12} /> 비공개</span>}
            {book.adminHidden && <span className="badge bd-admin-hidden"><Lock size={12} /> 관리자가 비공개로 돌린 책</span>}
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
                .map((kw, i) => (
                  <Link key={i} to={`/?q=${encodeURIComponent(kw.trim())}`} className="detail-keyword" title="이 키워드로 찾기">
                    #{kw.trim()}
                  </Link>
                ))}
            </div>
          )}

          {descKeywords ? (
            <div className="bd-keywords">
              {descKeywords.map((kw) => (
                <Link key={kw} to={`/?q=${encodeURIComponent(kw)}`} className="detail-keyword" title="이 키워드로 찾기">
                  #{kw}
                </Link>
              ))}
            </div>
          ) : (
            book.description && <p className="bd-desc">{book.description}</p>
          )}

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
            <LikeButton
              bookId={id}
              liked={book.likedByMe}
              count={book.likeCount}
              onChange={(liked, likeCount) => setBook((prev) => (prev ? { ...prev, likedByMe: liked, likeCount } : prev))}
            />
            <button type="button" className="icon-btn icon-btn--outline bd-share" onClick={handleShare} aria-label="공유하기" title="공유하기">
              <Share2 size={18} />
            </button>
          </div>

          {addMessage && !addSuccess && <p className="form-error bd-add-error">{addMessage}</p>}

          {isMine && book.status === "DONE" && (
            <Link to={`/book/${id}/edit`} className="btn btn--ghost btn--sm bd-edit">
              <PenLine size={14} /> 제목·본문 고치기 · 공개 설정
            </Link>
          )}

          {!isMine && (
            <button
              type="button"
              className="btn btn--ghost btn--sm bd-report"
              onClick={() => openReport({
                type: "BOOK",
                id: Number(id),
                label: `「${book.title}」`,
                authorId: book.publishedBy,
                authorName,
              })}
            >
              <Flag size={14} /> 신고
            </button>
          )}

          {admin && (
            <button type="button" className="btn btn--secondary btn--sm bd-admin" onClick={handleAdminToggleHidden}>
              <Lock size={14} /> {book.adminHidden ? "관리자: 다시 공개" : "관리자: 비공개로 돌리기"}
            </button>
          )}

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
            <span className="bd-stat-sub"><Heart size={11} aria-hidden="true" /> 좋아요 {formatCount(book.likeCount || 0)}</span>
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

      <BookSeries series={series} currentId={id} />

      {canContinue && <BookSequels bookId={id} sequels={sequels} />}

      {recommendations.length > 0 && (
        <Reveal as="section" className="rec-section" aria-labelledby="rec-title">
          <p className="eyebrow">Read Next</p>
          <h2 id="rec-title" className="section-title">이런 책은 어때요</h2>
          <p className="rec-section-sub">같은 작가의 책과 비슷한 장르의 인기 책을 골랐어요.</p>
          <BookRecommendations books={recommendations} authorId={book.publishedBy} />
        </Reveal>
      )}

      <BookReviews
        bookId={id}
        reviews={reviews}
        onChange={setReviews}
        averageRating={book.averageRating}
        loggedIn={loggedIn}
        me={me}
        admin={admin}
        isMine={isMine}
        onReport={(review) => openReport({
          type: "REVIEW",
          id: review.id,
          label: `${review.nickname}님의 리뷰`,
          authorId: review.userId,
          authorName: review.nickname,
        })}
      />

      <ReportDialog target={reportTarget} onClose={() => setReportTarget(null)} onBlocked={handleBlocked} />
    </div>
  );
};

export default BookDetail;
