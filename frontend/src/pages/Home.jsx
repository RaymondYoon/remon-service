import React, { useState, useEffect, useRef, useMemo } from "react";
import { Link, useLocation } from "react-router-dom";
import {
  Search, Sparkles, ArrowRight, BookOpen, Flame, TrendingUp, Hash, PenLine, ImageIcon, Star, Eye, CloudOff, X, Download,
} from "lucide-react";
import BookList from "../components/BookList";
import BentoCard from "../components/ui/BentoCard";
import SegmentedTabs from "../components/ui/SegmentedTabs";
import Reveal from "../components/ui/Reveal";
import EmptyState from "../components/ui/EmptyState";
import { coverUrl, COVER_WIDTH } from "../utils/cover";
import DefaultCover, { GENRE_KEYS } from "../components/DefaultCover";
import useInfiniteBooks from "../hooks/useInfiniteBooks";
import useInstallApp from "../hooks/useInstallApp";
import { getMyReadingBookIds, getBooksCursor, getMyLibrary, getTrendingBooks } from "../api/bookApi";
import { getLemonInfo } from "../api/userApi";
import { GENRES } from "../components/generate/generateOptions";
import { isLoggedIn } from "../utils/auth";
import useDemoLogin from "../hooks/useDemoLogin";
import { formatCount } from "../utils/format";
import "./Home.css";

const ALL = "전체";
const SORT_OPTIONS = [
  { value: "latest", label: "최신순", title: "새로 나온 이야기" },
  { value: "rating", label: "평점순", title: "평점 높은 책 TOP 12" },
  { value: "views", label: "조회수순", title: "많이 읽힌 책 TOP 12" },
  { value: "likes", label: "좋아요순", title: "좋아요 많은 책 TOP 12" },
];

const STEPS = [
  { icon: Hash, title: "키워드와 장르 고르기", desc: "최대 4개 키워드, 분위기·결말까지" },
  { icon: PenLine, title: "실시간으로 써지는 이야기", desc: "한 글자씩 써 내려가는 걸 지켜봐요" },
  { icon: ImageIcon, title: "표지까지 자동 완성", desc: "다 쓰면 표지 그림을 그려 줘요" },
];

const Cover = ({ book, className }) => (
  <div className={className}>
    {book.coverImageUrl ? (
      <img src={coverUrl(book.coverImageUrl, COVER_WIDTH.card)} alt="" loading="lazy" />
    ) : (
      <DefaultCover title={book.title} genre={book.genre} />
    )}
  </div>
);

/** 많이 읽힌 책 — 항목에 올리면(탭하면) 표지와 정보가 스르륵 펼쳐지는 목차형 리스트 */
const PopularList = ({ books }) => {
  const [active, setActive] = useState(0);
  if (books.length === 0) return <p className="hb-muted">아직 집계된 책이 없어요.</p>;

  return (
    <ol className="toc">
      {books.map((book, i) => {
        const open = i === active;
        return (
          <li key={book.id} className={`toc-item${open ? " toc-item--open" : ""}`}>
            <Link
              to={`/book/${book.id}`}
              state={{ from: "/" }}
              className="toc-link"
              onMouseEnter={() => setActive(i)}
              onFocus={() => setActive(i)}
            >
              <span className="toc-num">{String(i + 1).padStart(2, "0")}</span>
              <span className="toc-main">
                <span className="toc-title">{book.title}</span>
                <span className="toc-author">{book.authorNickname || book.author}</span>
              </span>
              <ArrowRight className="toc-arrow" size={16} aria-hidden="true" />
            </Link>
            <div className="toc-panel" aria-hidden={!open}>
              <div className="toc-panel-inner">
                <Cover book={book} className="toc-thumb" />
                <div className="toc-detail">
                  {book.genre && <span className="badge">{book.genre}</span>}
                  <span className="toc-stats">
                    {book.averageRating != null && (
                      <span><Star size={12} className="book-meta-star" /> {book.averageRating.toFixed(1)}</span>
                    )}
                    <span><Eye size={12} /> {formatCount(book.viewCount)}회 읽힘</span>
                  </span>
                </div>
              </div>
            </div>
          </li>
        );
      })}
    </ol>
  );
};

const Home = () => {
  const location = useLocation();
  const { showInstall, install } = useInstallApp();
  const loggedIn = isLoggedIn();
  const { enter: enterDemo, loading: demoLoading } = useDemoLogin();
  // 책 상세의 키워드를 누르면 /?q=키워드 로 온다
  const initialQuery = useMemo(() => new URLSearchParams(location.search).get("q")?.trim() || "", [location.search]);
  const [query, setQuery] = useState(initialQuery);
  const [searchTerm, setSearchTerm] = useState(initialQuery);
  const [genre, setGenre] = useState(ALL);
  const [sort, setSort] = useState("latest");
  const [libraryIds, setLibraryIds] = useState(new Set());
  const [featured, setFeatured] = useState(null);
  const [popular, setPopular] = useState([]);
  const [popularIsWeekly, setPopularIsWeekly] = useState(false);
  const [lemon, setLemon] = useState(null);
  const [continueBook, setContinueBook] = useState(null);
  const sentinelRef = useRef(null);
  const listRef = useRef(null);
  const isFirstMount = useRef(true);

  useEffect(() => {
    getBooksCursor({ sort: "rating", size: 1 })
      .then((res) => setFeatured(res.data.books?.[0] ?? null))
      .catch(() => {});
    // 이번 주 인기 책 — 아직 이번 주 기록이 적으면(3권 미만) 전체 조회수 순으로 대신한다
    getTrendingBooks()
      .then((res) => (Array.isArray(res.data) ? res.data : []))
      .catch(() => [])
      .then((weekly) => {
        if (weekly.length >= 3) {
          setPopular(weekly.slice(0, 5));
          setPopularIsWeekly(true);
          return;
        }
        getBooksCursor({ sort: "views", size: 5 })
          .then((res) => setPopular(res.data.books ?? []))
          .catch(() => {});
      });
    if (!loggedIn) return;
    getMyReadingBookIds()
      .then((res) => setLibraryIds(new Set(res.data)))
      .catch(() => {});
    getLemonInfo()
      .then((res) => setLemon(res.data))
      .catch(() => {});
    // 읽던 책 중 가장 최근에 읽은 것 (읽은 시각이 없는 예전 기록은 담은 시각으로)
    getMyLibrary()
      .then((res) => {
        const reading = (Array.isArray(res.data) ? res.data : []).filter((b) => b.status === "READING");
        const when = (b) => new Date(b.lastReadAt || b.savedAt || 0).getTime();
        reading.sort((a, b) => when(b) - when(a));
        setContinueBook(reading[0] ?? null);
      })
      .catch(() => {});
  }, [loggedIn]);

  useEffect(() => {
    if (!initialQuery) return;
    setQuery(initialQuery);
    listRef.current?.scrollIntoView({ block: "start" });
  }, [initialQuery]);

  useEffect(() => {
    const timer = setTimeout(() => setSearchTerm(query.trim()), 300);
    return () => clearTimeout(timer);
  }, [query]);

  const params = useMemo(
    () => ({ ...(searchTerm ? { keyword: searchTerm } : {}), sort }),
    [searchTerm, sort]
  );

  const { books, loading, error, hasMore, loadMore, retry } = useInfiniteBooks(params);

  const filteredBooks = useMemo(
    () => (genre === ALL ? books : books.filter((b) => b.genre === genre)),
    [books, genre]
  );

  // 로그인 직후 / 홈 링크 클릭 시 책 목록 재조회
  useEffect(() => {
    if (isFirstMount.current) {
      isFirstMount.current = false;
      if (location.state?.justLoggedIn) {
        window.history.replaceState({}, document.title);
        retry();
      }
      return;
    }
    if (location.state?.refresh || location.state?.justLoggedIn) {
      window.history.replaceState({}, document.title);
      retry();
    }
  }, [location.key]); // eslint-disable-line react-hooks/exhaustive-deps

  // Intersection Observer로 무한 스크롤
  // 로딩이 끝날 때마다 observer 를 새로 붙인다 — 새 observer 는 붙는 즉시 현재 교차 상태를 알려주므로
  // 큰 화면에서 첫 페이지 뒤에도 sentinel 이 계속 보이는 경우(교차 상태 변화 없음)에도 다음 페이지를 불러온다
  useEffect(() => {
    const el = sentinelRef.current;
    if (!el || loading || !hasMore) return undefined;
    const observer = new IntersectionObserver(
      (entries) => { if (entries[0].isIntersecting) loadMore(); },
      { rootMargin: "200px" }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [loadMore, loading, hasMore]);

  const scrollToList = () => listRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });

  const pickGenre = (g) => {
    setGenre(g);
    scrollToList();
  };

  const listTitle = searchTerm
    ? `"${searchTerm}" 검색 결과`
    : SORT_OPTIONS.find((o) => o.value === sort)?.title;

  return (
    <div className="page home">
      {/* ── 벤토 그리드 ── */}
      <section className="bento home-bento" aria-label="Remon 소개">
        <BentoCard className="hb-hero rise" tilt={false}>
          <p className="eyebrow">Remon — Short Fiction</p>
          <h1 className="hb-hero-title" lang="en">
            Stories,<br />
            <em>freshly squeezed.</em>
          </h1>
          <div className="hb-hero-actions">
            <Link to="/generate" className="btn btn--primary btn--lg">
              <Sparkles size={18} /> 책 만들기
            </Link>
            <Link to="/explore" className="btn btn--ghost btn--lg">
              둘러보기 <ArrowRight size={18} />
            </Link>
            {!loggedIn && (
              <button type="button" className="btn btn--ghost btn--lg" onClick={enterDemo} disabled={demoLoading}>
                <Eye size={18} /> 가입 없이 체험하기
              </button>
            )}
            {showInstall && (
              <button type="button" className="btn btn--ghost btn--lg" onClick={install}>
                <Download size={18} /> 앱으로 설치
              </button>
            )}
          </div>
          <form
            className="hb-search"
            role="search"
            onSubmit={(e) => { e.preventDefault(); scrollToList(); }}
          >
            <Search size={18} className="hb-search-icon" aria-hidden="true" />
            <input
              type="search"
              className="input hb-search-input"
              placeholder="제목 · 작가 · 장르 · 키워드 검색"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              aria-label="책 검색"
            />
            {query && (
              <button type="button" className="icon-btn icon-btn--sm hb-search-clear" onClick={() => setQuery("")} aria-label="검색어 지우기">
                <X size={16} />
              </button>
            )}
          </form>
        </BentoCard>

        {featured ? (
          <BentoCard as={Link} to={`/book/${featured.id}`} state={{ from: "/" }} className="hb-featured rise" style={{ "--rise-delay": "80ms" }}>
            <p className="bento-label"><Flame size={14} /> 평점 1위</p>
            <Cover book={featured} className="hb-featured-cover" />
            <div className="hb-featured-info">
              <h2 className="hb-featured-title">{featured.title}</h2>
              <p className="hb-featured-meta">
                {featured.authorNickname || featured.author}
                {featured.averageRating != null && (
                  <span><Star size={13} className="book-meta-star" /> {featured.averageRating.toFixed(1)}</span>
                )}
              </p>
            </div>
          </BentoCard>
        ) : (
          <BentoCard as={Link} to="/explore" className="hb-featured hb-featured--empty rise" style={{ "--rise-delay": "80ms" }}>
            <p className="bento-label"><Flame size={14} /> 평점 1위</p>
            <p className="hb-muted">첫 별점을 기다리는 중이에요. 둘러보고 별점을 남겨 보세요.</p>
          </BentoCard>
        )}

        <BentoCard className="hb-lemon rise" style={{ "--rise-delay": "140ms" }}>
          <p className="bento-label">Today</p>
          {loggedIn && lemon ? (
            <>
              <p className="hb-lemon-num">
                <span aria-hidden="true">🍋</span> {lemon.unlimited ? "∞" : lemon.lemonCount}
                {!lemon.unlimited && <span className="hb-lemon-max">/ {Math.max(lemon.maxDaily, lemon.lemonCount)}</span>}
              </p>
              <p className="hb-muted">
                {lemon.unlimited ? "관리자 계정 · 제한 없음" : lemon.lemonCount > 0 ? "오늘 만들 수 있는 책" : "내일 자정에 다시 충전돼요"}
              </p>
              {!lemon.unlimited && lemon.bonusAvailable && (
                <p className="hb-lemon-bonus">리뷰를 쓰면 레몬 +1</p>
              )}
            </>
          ) : (
            <>
              <p className="hb-lemon-num"><span aria-hidden="true">🍋</span> 2권</p>
              <p className="hb-muted">하루 두 권, 무료로 만들어요</p>
              {!loggedIn && (
                <Link to="/login" className="btn btn--secondary btn--sm hb-lemon-btn">로그인하고 시작</Link>
              )}
            </>
          )}
        </BentoCard>

        <BentoCard className="hb-steps rise" style={{ "--rise-delay": "200ms" }}>
          <p className="bento-label">How it works</p>
          <ol className="hb-step-list">
            {STEPS.map(({ icon: Icon, title, desc }) => (
              <li key={title} className="hb-step">
                <span className="hb-step-icon"><Icon size={16} /></span>
                <span>
                  <span className="hb-step-title">{title}</span>
                  <span className="hb-step-desc">{desc}</span>
                </span>
              </li>
            ))}
          </ol>
        </BentoCard>

        <Reveal className="hb-popular-wrap">
          <BentoCard className="hb-popular" tilt={false}>
            <p className="bento-label"><TrendingUp size={14} /> {popularIsWeekly ? "이번 주 인기 책" : "많이 읽힌 책"}</p>
            <PopularList books={popular} />
          </BentoCard>
        </Reveal>

        <Reveal className="hb-genres-wrap" delay={80}>
          <BentoCard className="hb-genres" tilt={false}>
            <p className="bento-label">장르로 찾기</p>
            <div className="hb-genre-grid">
              {GENRES.map((g) => (
                <button
                  key={g}
                  type="button"
                  className="hb-genre"
                  style={{ "--g-a": `var(--cover-${GENRE_KEYS[g]}-a)`, "--g-b": `var(--cover-${GENRE_KEYS[g]}-b)` }}
                  onClick={() => pickGenre(g)}
                >
                  <span className="hb-genre-dot" aria-hidden="true" />
                  {g}
                </button>
              ))}
            </div>
            <p className="hb-genres-hint">장르를 고르면 아래 목록이 그 장르만 보여 줘요.</p>
          </BentoCard>
        </Reveal>
      </section>

      {continueBook && (
        <Link
          to={`/book/${continueBook.bookId}/read`}
          state={{ from: "/", lastReadPage: continueBook.lastReadPage ?? 0 }}
          className="card home-continue"
        >
          <span className="home-continue-icon"><BookOpen size={18} /></span>
          <span className="home-continue-text">
            <span className="home-continue-label">읽던 책 이어서 읽기</span>
            <span className="home-continue-title">{continueBook.title}</span>
          </span>
          <ArrowRight size={18} className="home-continue-arrow" aria-hidden="true" />
        </Link>
      )}

      {/* ── 전체 목록 ── */}
      <section ref={listRef} className="home-list" aria-labelledby="home-list-title">
        <div className="home-list-head">
          <div>
            <p className="eyebrow">Library</p>
            <h2 id="home-list-title" className="section-title">{listTitle}</h2>
          </div>
          <SegmentedTabs options={SORT_OPTIONS} value={sort} onChange={setSort} ariaLabel="정렬" />
        </div>

        <div className="chip-row chip-row--scroll chip-row--filter" role="group" aria-label="장르 필터">
          {[ALL, ...GENRES].map((g) => (
            <button
              key={g}
              type="button"
              className={`chip${genre === g ? " chip--active" : ""}`}
              onClick={() => setGenre(g)}
              aria-pressed={genre === g}
            >
              {g}
            </button>
          ))}
        </div>

        {error ? (
          <EmptyState
            icon={CloudOff}
            title="지금 서버가 잠시 쉬고 있어요"
            desc="곧 돌아올게요. 잠깐 기다렸다가 다시 시도해 주세요."
            action={<button type="button" className="btn btn--secondary" onClick={retry}>다시 시도</button>}
          />
        ) : (
          <>
            <BookList
              books={filteredBooks}
              loading={loading && books.length === 0}
              error={null}
              emptyMessage={searchTerm || genre !== ALL ? "조건에 맞는 책이 없어요." : "아직 등록된 책이 없어요."}
              libraryIds={libraryIds}
            />

            {/* 무한 스크롤 sentinel */}
            <div ref={sentinelRef} className="home-sentinel" />

            {loading && books.length > 0 && (
              <div className="home-load-more"><div className="spinner" /></div>
            )}

            {!hasMore && books.length > 0 && (
              <p className="home-end-msg">모든 책을 불러왔어요</p>
            )}
          </>
        )}
      </section>
    </div>
  );
};

export default Home;
