import React, { useEffect, useState } from "react";
import { Heart } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { likeBook, unlikeBook } from "../../api/bookApi";
import { isLoggedIn } from "../../utils/auth";
import { useToast } from "../../hooks/useToast";
import { formatCount } from "../../utils/format";

/** 좋아요 버튼 — 누르면 바로 바뀌고, 서버가 거절하면 되돌린다 */
const LikeButton = ({ bookId, liked: initialLiked, count: initialCount, onChange }) => {
  const [liked, setLiked] = useState(Boolean(initialLiked));
  const [count, setCount] = useState(initialCount || 0);
  const [busy, setBusy] = useState(false);
  const navigate = useNavigate();
  const showToast = useToast();

  useEffect(() => {
    setLiked(Boolean(initialLiked));
    setCount(initialCount || 0);
  }, [bookId, initialLiked, initialCount]);

  const toggle = async () => {
    if (!isLoggedIn()) { navigate("/login"); return; }
    if (busy) return;
    const next = !liked;
    setBusy(true);
    setLiked(next);
    const optimistic = Math.max(0, count + (next ? 1 : -1));
    setCount(optimistic);
    onChange?.(next, optimistic); // 같은 화면의 다른 숫자(조회수 옆 좋아요 수)도 바로 바뀌게
    try {
      const res = await (next ? likeBook(bookId) : unlikeBook(bookId));
      setLiked(Boolean(res.data.liked));
      setCount(res.data.likeCount || 0);
      onChange?.(Boolean(res.data.liked), res.data.likeCount || 0);
    } catch {
      setLiked(!next);
      setCount(count);
      onChange?.(!next, count);
      showToast("좋아요를 반영하지 못했어요.", "error");
    } finally {
      setBusy(false);
    }
  };

  return (
    <button
      type="button"
      className={`bd-like${liked ? " bd-like--on" : ""}`}
      onClick={toggle}
      aria-pressed={liked}
      aria-label={liked ? "좋아요 취소" : "좋아요"}
      title={liked ? "좋아요 취소" : "좋아요"}
    >
      <Heart size={18} />
      <span className="bd-like-count">{formatCount(count)}</span>
    </button>
  );
};

export default LikeButton;
