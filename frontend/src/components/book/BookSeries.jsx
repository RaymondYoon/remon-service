import React, { useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import { Layers, ArrowRight } from "lucide-react";
import Reveal from "../ui/Reveal";

/**
 * 시리즈 한눈에 보기 — 첫 편부터 지금 책까지 이어진 순서.
 * series: 첫 편 → 현재 책 순서의 목록 (2편 이상일 때만 보인다)
 */
const BookSeries = ({ series, currentId }) => {
  // 편수가 많아 옆으로 넘칠 때 지금 책이 보이도록 줄 안에서만 옮긴다 (페이지 스크롤은 건드리지 않음)
  const listRef = useRef(null);
  useEffect(() => {
    const list = listRef.current;
    const current = list?.querySelector(".bd-series-item--current");
    if (list && current) list.scrollLeft = current.offsetLeft - list.offsetLeft - 16;
  }, [series, currentId]);

  if (!Array.isArray(series) || series.length < 2) return null;
  return (
    <Reveal as="nav" className="bd-series" aria-label="시리즈 순서">
      <div className="bd-series-head">
        <p className="bento-label">
          <Layers size={14} /> 시리즈 · {series.length}편째 이야기
        </p>
        <Link to={`/series/${currentId}`} className="bd-series-all">시리즈 모아 보기 <ArrowRight size={13} /></Link>
      </div>
      <ol className="bd-series-list" ref={listRef}>
        {series.map((b, i) => {
          const current = String(b.id) === String(currentId);
          const body = (
            <>
              <span className="bd-series-no">{i + 1}편</span>
              <span className="bd-series-title">{b.title}</span>
              <span className="bd-series-author">{b.authorNickname || b.author}</span>
            </>
          );
          return (
            <li key={b.id}>
              {current ? (
                <span className="bd-series-item bd-series-item--current" aria-current="page">{body}</span>
              ) : (
                <Link to={`/book/${b.id}`} className="bd-series-item">{body}</Link>
              )}
            </li>
          );
        })}
      </ol>
    </Reveal>
  );
};

export default BookSeries;
