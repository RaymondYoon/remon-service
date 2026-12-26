import React from "react";
import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import { coverUrl, COVER_WIDTH } from "../../utils/cover";
import DefaultCover from "../DefaultCover";
import "./BookRecommendations.css";

/**
 * 다음에 읽을 책 목록 — 책 상세의 "이런 책은 어때요" 와 읽기 화면 마지막 쪽에서 함께 쓴다.
 * authorId: 지금 책의 작가 — 같은 작가의 책이면 "같은 작가", 아니면 장르를 꼬리표로 붙인다.
 */
const BookRecommendations = ({ books, authorId, linkState }) => (
  <ul className="rec-list">
    {books.map((b) => (
      <li key={b.id}>
        <Link to={`/book/${b.id}`} state={linkState} className="rec-item">
          <div className="rec-cover">
            {b.coverImageUrl
              ? <img src={coverUrl(b.coverImageUrl, COVER_WIDTH.thumb)} alt="" loading="lazy" />
              : <DefaultCover title={b.title} genre={b.genre} />}
          </div>
          <div className="rec-info">
            <span className="rec-tag">
              {authorId && b.publishedBy === authorId ? "같은 작가" : b.genre}
            </span>
            <span className="rec-title">{b.title}</span>
            <span className="rec-author">{b.authorNickname || b.author}</span>
          </div>
          <ArrowRight size={16} className="rec-arrow" aria-hidden="true" />
        </Link>
      </li>
    ))}
  </ul>
);

export default BookRecommendations;
