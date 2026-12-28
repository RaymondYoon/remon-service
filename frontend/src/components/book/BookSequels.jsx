import React from "react";
import { Link } from "react-router-dom";
import { PenLine, ArrowRight } from "lucide-react";
import { coverUrl, COVER_WIDTH } from "../../utils/cover";
import DefaultCover from "../DefaultCover";
import Avatar from "../Avatar";
import Reveal from "../ui/Reveal";

/** 이어지는 이야기 — 이 책을 이어 쓴 다음 편 목록 + "다음 이야기 쓰기" */
const BookSequels = ({ bookId, sequels }) => (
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
          {sequels.length > 0 && (
            <>
              {" "}
              <Link to={`/series/${bookId}`} className="bd-series-all">시리즈 모아 보기 <ArrowRight size={13} /></Link>
            </>
          )}
        </p>
      </div>
      <Link to={`/generate?sequelOf=${bookId}`} className="btn btn--primary bd-sequel-cta">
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
                  ? <img src={coverUrl(s.coverImageUrl, COVER_WIDTH.thumb)} alt="" loading="lazy" />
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
);

export default BookSequels;
