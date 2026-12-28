import React, { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { BookOpen, Check, CloudOff, GitBranch, Layers, PenLine, Star } from "lucide-react";
import { getFullSeries, getMyLibrary } from "../api/bookApi";
import { isLoggedIn } from "../utils/auth";
import { coverUrl, COVER_WIDTH } from "../utils/cover";
import DefaultCover from "../components/DefaultCover";
import Avatar from "../components/Avatar";
import PageHeader from "../components/ui/PageHeader";
import EmptyState from "../components/ui/EmptyState";
import Reveal from "../components/ui/Reveal";
import "./SeriesPage.css";

/**
 * 시리즈 모아 보기 — 한 시리즈의 모든 편을 첫 편부터 순서대로.
 * 한 책을 여러 사람이 이어 쓸 수 있어 같은 편수에 여러 권(갈래)이 있을 수 있다.
 * 주소의 id 는 시리즈 안의 아무 책이나 된다.
 */
const SeriesPage = () => {
  const { id } = useParams();
  const [books, setBooks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  // 책 id → 내 서재 상태 (READING / DONE) — 어디까지 읽었는지 표시
  const [reading, setReading] = useState({});
  const loggedIn = isLoggedIn();

  useEffect(() => {
    setLoading(true);
    setError(false);
    getFullSeries(id)
      .then((res) => setBooks(Array.isArray(res.data) ? res.data : []))
      .catch(() => setError(true))
      .finally(() => setLoading(false));
  }, [id]);

  useEffect(() => {
    if (!loggedIn) return;
    getMyLibrary()
      .then((res) => {
        const map = {};
        (res.data || []).forEach((item) => { map[item.bookId] = item.status; });
        setReading(map);
      })
      .catch(() => {});
  }, [loggedIn]);

  // 편수별로 묶는다 (서버가 편수 순서로 준다)
  const episodes = useMemo(() => {
    const groups = [];
    books.forEach((book) => {
      const last = groups[groups.length - 1];
      if (last && last.episode === book.episode) last.books.push(book);
      else groups.push({ episode: book.episode, books: [book] });
    });
    return groups;
  }, [books]);

  if (loading) return <EmptyState loading title="시리즈를 불러오는 중..." />;
  if (error || books.length === 0) {
    return (
      <EmptyState
        icon={CloudOff}
        title="시리즈를 찾을 수 없어요."
        action={<Link to="/" className="btn btn--secondary">홈으로</Link>}
      />
    );
  }

  const first = books[0];
  // 이어서 읽을 책: 아직 다 읽지 않은 첫 책 (모두 읽었으면 없음)
  const next = books.find((b) => reading[b.id] !== "DONE");
  const startedAny = books.some((b) => reading[b.id] === "READING" || reading[b.id] === "DONE");
  const last = books[books.length - 1];

  return (
    <div className="page">
      <PageHeader
        eyebrow="Series"
        title={`「${first.title}」 시리즈`}
        sub={`모두 ${episodes.length}편 · ${books.length}권${books.length > episodes.length ? " (여러 사람이 이어 써서 갈래가 있어요)" : ""}`}
        actions={
          <>
            {next && (
              <Link to={`/book/${next.id}/read`} className="btn btn--primary">
                <BookOpen size={16} /> {startedAny ? `${next.episode}편 이어서 읽기` : "1편부터 읽기"}
              </Link>
            )}
            <Link to={`/generate?sequelOf=${last.id}`} className="btn btn--secondary">
              <PenLine size={16} /> 다음 이야기 쓰기
            </Link>
          </>
        }
      />

      <ol className="sr-list">
        {episodes.map((group, gi) => (
          <Reveal as="li" key={group.episode} className="sr-episode" delay={(gi % 5) * 60}>
            <div className="sr-episode-head">
              <span className="sr-episode-no"><Layers size={14} /> {group.episode}편</span>
              {group.books.length > 1 && (
                <span className="sr-episode-branch"><GitBranch size={13} /> 갈래 {group.books.length}개</span>
              )}
            </div>
            <ul className="sr-books">
              {group.books.map((book) => {
                const status = reading[book.id];
                const current = String(book.id) === String(id);
                return (
                  <li key={book.id}>
                    <Link to={`/book/${book.id}`} className={`card sr-book${current ? " sr-book--current" : ""}`}>
                      <div className="sr-cover">
                        {book.coverImageUrl
                          ? <img src={coverUrl(book.coverImageUrl, COVER_WIDTH.thumb)} alt="" loading="lazy" />
                          : <DefaultCover title={book.title} genre={book.genre} />}
                      </div>
                      <div className="sr-info">
                        <span className="sr-title">{book.title}</span>
                        {book.episode > 1 && book.parentTitle && group.books.length > 1 && (
                          <span className="sr-parent">「{book.parentTitle}」에서 이어짐</span>
                        )}
                        <span className="sr-author">
                          <Avatar name={book.authorAvatar} size="xs" /> {book.authorNickname || book.author}
                        </span>
                        <span className="sr-meta">
                          {book.averageRating != null && (
                            <span><Star size={12} /> {book.averageRating.toFixed(1)}</span>
                          )}
                          {status === "DONE" && <span className="sr-read sr-read--done"><Check size={12} /> 다 읽음</span>}
                          {status === "READING" && <span className="sr-read">읽는 중</span>}
                        </span>
                      </div>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </Reveal>
        ))}
      </ol>
    </div>
  );
};

export default SeriesPage;
