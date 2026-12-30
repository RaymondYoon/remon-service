import React, { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, CloudOff, Globe, Lock, Save } from "lucide-react";
import EmptyState from "../components/ui/EmptyState";
import PageHeader from "../components/ui/PageHeader";
import SegmentedTabs from "../components/ui/SegmentedTabs";
import CoverRegenerate from "../components/book/CoverRegenerate";
import { getBookById, updateBook } from "../api/bookApi";
import { getErrorMessage } from "../api/errors";
import { getUser } from "../utils/auth";
import { useToast } from "../hooks/useToast";
import "./BookEdit.css";

const TITLE_MAX = 100;
const CONTENT_MAX = 30000;

/** 내 책 고치기 — 제목·본문·공개 여부 */
const BookEdit = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const showToast = useToast();
  const me = getUser();

  const [book, setBook] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [visibility, setVisibility] = useState("public");
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");

  useEffect(() => {
    let alive = true;
    setLoading(true);
    getBookById(id)
      .then((res) => {
        if (!alive) return;
        const b = res.data;
        if (!me?.id || b.publishedBy !== me.id) {
          setError("내가 만든 책만 고칠 수 있어요.");
        } else if (b.status !== "DONE") {
          setError("완성된 책만 고칠 수 있어요.");
        } else {
          setBook(b);
          setTitle(b.title || "");
          setContent(b.content || "");
          setVisibility(b.public === false ? "private" : "public");
        }
      })
      .catch(() => alive && setError("책 정보를 불러오지 못했습니다."))
      .finally(() => alive && setLoading(false));
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  if (loading) return <div className="page"><EmptyState loading title="책을 펼치는 중..." /></div>;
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

  const dirty = title !== (book.title || "") || content !== (book.content || "")
    || (visibility === "private") !== (book.public === false);

  const handleSave = async (e) => {
    e.preventDefault();
    if (!title.trim()) { setFormError("제목을 입력해 주세요."); return; }
    if (!content.trim()) { setFormError("본문을 입력해 주세요."); return; }
    setSaving(true);
    setFormError("");
    try {
      await updateBook(id, { title: title.trim(), content: content.trim(), isPublic: visibility === "public" });
      showToast("고친 내용을 저장했어요.", "success");
      navigate(`/book/${id}`, { replace: true });
    } catch (err) {
      setFormError(getErrorMessage(err, "저장하지 못했습니다. 잠시 후 다시 시도해 주세요."));
    } finally {
      setSaving(false);
    }
  };

  const handleCancel = () => {
    if (dirty && !window.confirm("고친 내용이 저장되지 않아요. 나갈까요?")) return;
    navigate(`/book/${id}`);
  };

  return (
    <div className="page edit-page">
      <button type="button" className="btn btn--ghost btn--sm detail-back" onClick={handleCancel}>
        <ArrowLeft size={16} /> 책으로 돌아가기
      </button>
      <PageHeader eyebrow="Edit" title="내 책 고치기" sub="제목과 본문을 다듬고, 다른 사람에게 보일지 정할 수 있어요." />

      <CoverRegenerate book={book} />

      <form className="card edit-form" onSubmit={handleSave}>
        <div className="edit-field">
          <label className="field-label" htmlFor="edit-title">제목</label>
          <input
            id="edit-title"
            className="input"
            type="text"
            value={title}
            maxLength={TITLE_MAX}
            onChange={(e) => setTitle(e.target.value)}
          />
        </div>

        <div className="edit-field">
          <span className="field-label">공개 설정</span>
          {!book.adminHidden && (<>
          <SegmentedTabs
            ariaLabel="공개 설정"
            value={visibility}
            onChange={setVisibility}
            options={[
              { value: "public", label: <><Globe size={14} /> 공개</> },
              { value: "private", label: <><Lock size={14} /> 나만 보기</> },
            ]}
          />
          <p className="field-hint">
            {visibility === "public"
              ? "홈·둘러보기에 보이고, 누구나 읽고 이어 쓸 수 있어요."
              : "목록에서 사라지고 나만 볼 수 있어요. 이미 이어 쓴 다음 편은 그대로 남아요."}
          </p>
          </>)}
          {book.adminHidden && (
            <p className="field-hint edit-admin-hidden">
              관리자가 비공개로 돌린 책이에요. 나만 볼 수 있고, 공개 설정은 바꿀 수 없어요. 제목과 본문은 고칠 수 있어요.
            </p>
          )}
        </div>

        <div className="edit-field">
          <label className="field-label" htmlFor="edit-content">
            본문 <span className="edit-count">{content.length.toLocaleString("ko-KR")} / {CONTENT_MAX.toLocaleString("ko-KR")}자</span>
          </label>
          <textarea
            id="edit-content"
            className="textarea edit-content"
            value={content}
            maxLength={CONTENT_MAX}
            onChange={(e) => setContent(e.target.value)}
            rows={20}
          />
          <p className="field-hint">문단 사이는 빈 줄로 나눠 주세요.</p>
        </div>

        {formError && <p className="form-error" role="alert">{formError}</p>}

        <div className="edit-actions">
          <button type="button" className="btn btn--secondary" onClick={handleCancel}>취소</button>
          <button type="submit" className="btn btn--primary" disabled={saving || !dirty}>
            <Save size={16} /> {saving ? "저장 중…" : "저장"}
          </button>
        </div>
      </form>
    </div>
  );
};

export default BookEdit;
