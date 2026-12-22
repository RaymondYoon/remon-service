import React, { useState, useEffect, useCallback, useRef } from "react";
import { useParams, useNavigate, useLocation } from "react-router-dom";
import HTMLFlipBook from "react-pageflip";
import { getBookById, startReading, savePage, markAsDone } from "../api/bookApi";
import { isLoggedIn, getUser } from "../utils/auth";
import { ArrowLeft, ChevronLeft, ChevronRight, Minus, Plus, Moon, Sun, CloudOff } from "lucide-react";
import usePagination from "../hooks/usePagination";
import { useTheme } from "../hooks/useTheme";
import EmptyState from "../components/ui/EmptyState";
import "./ReadPage.css";

const SAVE_DEBOUNCE_MS = 1500;

// 본문 글자 크기 단계 (px) — 바꾸면 페이지를 다시 나눈다
const FONT_SIZES = [14, 15, 16, 17, 18, 20];
const DEFAULT_FONT_INDEX = 2;
const FONT_KEY = "remon_read_font";

const loadFontIndex = () => {
  const saved = parseInt(localStorage.getItem(FONT_KEY) ?? "", 10);
  return saved >= 0 && saved < FONT_SIZES.length ? saved : DEFAULT_FONT_INDEX;
};

const LS_KEY = (email, bookId) =>
  email ? `remon_page_${email}_${bookId}` : `remon_page_${bookId}`;

const BookPage = React.forwardRef(({ paragraphs, pageNum }, ref) => (
  <div className="flip-page" ref={ref}>
    <div className="flip-page-inner">
      <div className="flip-page-content">
        {paragraphs.map((para, i) => (
          <p key={i} className="read-para">{para}</p>
        ))}
      </div>
      <span className="flip-page-num">{pageNum}</span>
    </div>
  </div>
));
BookPage.displayName = "BookPage";

// 책 페이지와 동일한 flex 레이아웃 — 렌더 후 본문 칸 높이 측정용
function PageMeasureFrame({ dim, contentMeasureRef, fontStyle }) {
  return (
    <div
      className="read-page-measure"
      style={{ width: dim.width, height: dim.height, ...fontStyle }}
      aria-hidden="true"
    >
      <div className="flip-page">
        <div className="flip-page-inner">
          <div className="flip-page-content" ref={contentMeasureRef} />
          <span className="flip-page-num">999</span>
        </div>
      </div>
    </div>
  );
}

const ReadPage = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const from = location.state?.from ?? null;
  const initialPage = location.state?.lastReadPage ?? null;

  const [book, setBook] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const bookRef = useRef(null);
  const saveTimer = useRef(null);
  const loggedIn = isLoggedIn();
  const userEmail = getUser()?.email ?? null;
  const { theme, toggleTheme } = useTheme();
  const [fontIndex, setFontIndex] = useState(loadFontIndex);
  const fontSize = FONT_SIZES[fontIndex];
  const fontStyle = { "--read-font-size": `${fontSize}px` };

  const changeFont = (delta) => {
    setFontIndex((prev) => {
      const next = Math.min(FONT_SIZES.length - 1, Math.max(0, prev + delta));
      localStorage.setItem(FONT_KEY, String(next));
      return next;
    });
  };

  const {
    pages,
    pagesReady,
    currentPage,
    goToPage,
    dim,
    contentMeasureRef,
    totalPagesRef,
    resetPagination,
  } = usePagination({
    content: book?.content,
    ready: !loading,
    storageKey: LS_KEY(userEmail, id),
    initialPage,
    fontSize,
  });

  useEffect(() => {
    resetPagination();

    const fetchBook = async () => {
      setLoading(true);
      setError(null);
      try {
        const response = await getBookById(id);
        setBook(response.data);
        if (loggedIn) startReading(id).catch(() => {});
      } catch {
        setError("책 정보를 불러오지 못했습니다.");
      } finally {
        setLoading(false);
      }
    };
    fetchBook();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const onFlip = useCallback(
    (e) => {
      const page = e.data;
      goToPage(page);
      localStorage.setItem(LS_KEY(userEmail, id), String(page));

      if (loggedIn) {
        if (page === totalPagesRef.current - 1) markAsDone(id).catch(() => {});
        if (saveTimer.current) clearTimeout(saveTimer.current);
        saveTimer.current = setTimeout(
          () => savePage(id, page).catch(() => {}),
          SAVE_DEBOUNCE_MS
        );
      }
    },
    [id, loggedIn, userEmail, goToPage, totalPagesRef]
  );

  const goNext = useCallback(() => bookRef.current?.pageFlip().flipNext(), []);
  const goPrev = useCallback(() => bookRef.current?.pageFlip().flipPrev(), []);

  useEffect(() => {
    const handleKey = (e) => {
      if (e.key === "ArrowRight") goNext();
      if (e.key === "ArrowLeft") goPrev();
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [goNext, goPrev]);

  if (loading) {
    return <EmptyState loading title="책을 펼치는 중..." />;
  }

  if (error || !book) {
    return (
      <EmptyState
        icon={CloudOff}
        title={error || "책을 찾을 수 없어요."}
        action={<button type="button" className="btn btn--secondary" onClick={() => navigate(-1)}>돌아가기</button>}
      />
    );
  }

  const measureFrame = (
    <PageMeasureFrame dim={dim} contentMeasureRef={contentMeasureRef} fontStyle={fontStyle} />
  );

  if (!pagesReady) {
    return (
      <>
        {measureFrame}
        <EmptyState loading title="페이지를 준비하고 있어요" />
      </>
    );
  }

  if (pages.length === 0) {
    return (
      <>
        {measureFrame}
        <EmptyState
          icon={CloudOff}
          title="본문이 없어요."
          action={
            <button
              type="button"
              className="btn btn--secondary"
              onClick={() => navigate(`/book/${id}`, { replace: true, state: { from } })}
            >
              책 정보로
            </button>
          }
        />
      </>
    );
  }

  const isLastPage = currentPage >= pages.length - 1;
  // 헤더·진행바를 책 너비에 맞춘다 (데스크톱은 두 쪽 너비)
  const bookWidthStyle = !dim.isMobile ? { maxWidth: dim.width * 2 } : undefined;

  return (
    <div className="read-container" style={fontStyle}>
      {measureFrame}
      <div className="read-header" style={bookWidthStyle}>
        <button
          type="button"
          className="read-back-btn"
          onClick={() =>
            navigate(`/book/${id}`, { replace: true, state: { from } })
          }
          aria-label="책 정보로 돌아가기"
        >
          <ArrowLeft size={18} />
        </button>
        <span className="read-title">{book.title}</span>

        {/* 플로팅 툴바 — 글자 크기 · 테마 */}
        <div className="read-toolbar" role="toolbar" aria-label="읽기 설정">
          <button
            type="button"
            className="read-tool"
            onClick={() => changeFont(-1)}
            disabled={fontIndex === 0}
            aria-label="글자 작게"
          >
            <Minus size={14} />
          </button>
          <span className="read-tool-size" aria-live="polite">
            <span className="read-tool-aa">가</span>
            {fontSize}
          </span>
          <button
            type="button"
            className="read-tool"
            onClick={() => changeFont(1)}
            disabled={fontIndex === FONT_SIZES.length - 1}
            aria-label="글자 크게"
          >
            <Plus size={14} />
          </button>
          <span className="read-tool-divider" aria-hidden="true" />
          <button
            type="button"
            className="read-tool"
            onClick={toggleTheme}
            aria-label={theme === "light" ? "다크 모드로 전환" : "라이트 모드로 전환"}
          >
            {theme === "light" ? <Moon size={15} /> : <Sun size={15} />}
          </button>
        </div>
      </div>

      <div className="read-progress-bar" style={bookWidthStyle}>
        <div
          className="read-progress-fill"
          style={{ width: `${((currentPage + 1) / pages.length) * 100}%` }}
        />
      </div>

      <div
        className="read-book"
        style={bookWidthStyle}
      >
        <HTMLFlipBook
          key={`${dim.width}x${dim.height}-${pages.length}-${dim.isMobile}`}
          ref={bookRef}
          width={dim.width}
          height={dim.height}
          size="fixed"
          usePortrait={dim.isMobile}
          flippingTime={600}
          drawShadow={!dim.isMobile}
          showCover={false}
          showPageCorners={false}
          mobileScrollSupport={false}
          useMouseEvents={true}
          swipeDistance={30}
          onFlip={onFlip}
          startPage={currentPage}
          maxShadowOpacity={0.35}
          className="html-flipbook"
        >
          {pages.map((paragraphs, i) => (
            <BookPage
              key={i}
              paragraphs={paragraphs}
              pageNum={i + 1}
            />
          ))}
        </HTMLFlipBook>

        <div className="read-nav">
          <button
            className="read-nav-btn"
            onClick={goPrev}
            disabled={currentPage === 0}
            aria-label="이전 페이지"
          >
            <ChevronLeft size={18} /> 이전
          </button>
          <span className="read-page-num">
            {currentPage + 1} / {pages.length}
          </span>
          <button
            className="read-nav-btn"
            onClick={goNext}
            disabled={isLastPage}
            aria-label="다음 페이지"
          >
            다음 <ChevronRight size={18} />
          </button>
        </div>
      </div>
    </div>
  );
};

export default ReadPage;
