import React, { useState, useEffect } from "react";
import { useNavigate, useSearchParams, Link } from "react-router-dom";
import { generateBook, getBookById } from "../api/bookApi";
import { getLemonInfo } from "../api/userApi";
import { useBookGeneration } from "../context/BookGenerationContext";
import { useToast } from "../hooks/useToast";
import { Sparkles, CornerDownRight, X } from "lucide-react";
import LemonFall from "../components/LemonFall";
import PageHeader from "../components/ui/PageHeader";
import LemonPanel from "../components/generate/LemonPanel";
import GenerateField from "../components/generate/GenerateField";
import ChipGroup from "../components/generate/ChipGroup";
import KeywordInput from "../components/generate/KeywordInput";
import NameListInput from "../components/generate/NameListInput";
import {
  GENRES, TONES, ENDINGS, VIEWPOINTS, PROTAGONIST_TRAITS,
  MAX_KEYWORDS, MAX_TONES, MAX_TRAITS, MAX_PROTAGONISTS, MAX_CHARACTERS,
} from "../components/generate/generateOptions";
import { getErrorMessage } from "../api/errors";
import "./GeneratePage.css";

const GENRE_OPTIONS = GENRES.map((g) => ({ value: g, label: g }));
const TRAIT_OPTIONS = PROTAGONIST_TRAITS.map((t) => ({ value: t, label: t }));
const labelOf = (options, value) => options.find((o) => o.value === value)?.label ?? value;

const GeneratePage = () => {
  const navigate = useNavigate();
  const { startGeneration } = useBookGeneration();
  const showToast = useToast();
  const [searchParams, setSearchParams] = useSearchParams();
  const sequelOf = searchParams.get("sequelOf");
  const [parentBook, setParentBook] = useState(null);

  const [keywordInput, setKeywordInput] = useState("");
  const [keywords, setKeywords]         = useState([]);
  const [genre, setGenre]               = useState(GENRES[0]);
  const [tones, setTones]               = useState(["WARM"]);
  const [ending, setEnding]             = useState("HAPPY");
  const [protagonistNames, setProtagonistNames] = useState([""]);
  const [characters, setCharacters]     = useState([]);
  const [synopsis, setSynopsis] = useState("");
  const [viewpoint, setViewpoint]             = useState("3인칭");
  const [protagonistTraits, setProtagonistTraits] = useState([]);
  const [loading, setLoading]           = useState(false);
  const [error, setError]               = useState("");
  const [lemonTrigger, setLemonTrigger] = useState(0);
  const [lemonInfo, setLemonInfo] = useState({ lemonCount: 3, maxDaily: 3, usedToday: 0 });

  useEffect(() => {
    getLemonInfo()
      .then((res) => setLemonInfo(res.data))
      .catch(() => {});
  }, []);

  // 이어 쓰기: 앞 편의 장르·분위기·키워드를 그대로 채워 둔다 (바꿔도 된다)
  useEffect(() => {
    if (!sequelOf) { setParentBook(null); return; }
    let active = true;
    getBookById(sequelOf)
      .then((res) => {
        if (!active) return;
        const parent = res.data;
        setParentBook(parent);
        if (GENRES.includes(parent.genre)) setGenre(parent.genre);
        const parentTones = (parent.tone || "").split(",").map((t) => t.trim())
          .filter((t) => TONES.some((o) => o.value === t)).slice(0, MAX_TONES);
        if (parentTones.length > 0) setTones(parentTones);
        const parentKeywords = (parent.description || "").replace(/^키워드:\s*/, "").split(",")
          .map((k) => k.trim()).filter(Boolean).slice(0, MAX_KEYWORDS);
        if (parentKeywords.length > 0) setKeywords(parentKeywords);
      })
      .catch(() => {
        if (active) showToast("이어 쓸 책을 불러오지 못했어요", "error");
      });
    return () => { active = false; };
  }, [sequelOf]); // eslint-disable-line react-hooks/exhaustive-deps

  const cancelSequel = () => {
    setParentBook(null);
    setSearchParams({}, { replace: true });
  };

  const toggleTone = (value) => {
    if (tones.includes(value)) {
      if (tones.length > 1) setTones(tones.filter((t) => t !== value));
    } else {
      if (tones.length >= MAX_TONES) { showToast("최대 2개까지 선택 가능해요", "error"); return; }
      setTones([...tones, value]);
    }
  };

  const toggleTrait = (trait) => {
    if (protagonistTraits.includes(trait)) {
      setProtagonistTraits(protagonistTraits.filter((t) => t !== trait));
    } else {
      if (protagonistTraits.length >= MAX_TRAITS) { showToast("최대 3개까지 선택 가능해요", "error"); return; }
      setProtagonistTraits([...protagonistTraits, trait]);
    }
  };

  const addKeyword = () => {
    const trimmed = keywordInput.trim().replace(/,$/, "");
    if (!trimmed) return;
    if (keywords.length >= MAX_KEYWORDS) {
      setError("키워드는 최대 4개까지 입력할 수 있어요.");
      return;
    }
    if (keywords.includes(trimmed)) {
      setKeywordInput("");
      return;
    }
    setKeywords([...keywords, trimmed]);
    setKeywordInput("");
    setError("");
  };

  const removeKeyword = (kw) => {
    setKeywords(keywords.filter((k) => k !== kw));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    const allKeywords = [...keywords];
    const trimmed = keywordInput.trim();
    if (trimmed && !allKeywords.includes(trimmed) && allKeywords.length < MAX_KEYWORDS) {
      allKeywords.push(trimmed);
    }

    if (allKeywords.length === 0) {
      setError("키워드를 1개 이상 입력해주세요.");
      return;
    }

    setLemonTrigger((prev) => prev + 1);
    setLoading(true);

    const validProtagonistNames = protagonistNames.map((n) => n.trim()).filter(Boolean);
    const validCharacters = characters.map((c) => c.trim()).filter(Boolean);

    try {
      const response = await generateBook({
        keywords: allKeywords,
        genre,
        tone: tones,
        ending,
        protagonistNames: validProtagonistNames.length > 0 ? validProtagonistNames : null,
        viewpoint,
        protagonistTrait: protagonistTraits.length > 0 ? protagonistTraits : null,
        synopsis: synopsis.trim() || null,
        characters: validCharacters.length > 0 ? validCharacters : null,
        parentBookId: parentBook ? parentBook.id : null,
      });
      getLemonInfo()
        .then((res) => setLemonInfo(res.data))
        .catch(() => {});
      const bookId = response.data.id;
      startGeneration(bookId);
      navigate(`/writing/${bookId}`);
    } catch (err) {
      const msg = getErrorMessage(err, "책 생성 요청에 실패했습니다. 잠시 후 다시 시도해주세요.");
      setError(msg);
      setLoading(false);
    }
  };

  return (
    <div className="page generate">
      <LemonFall trigger={lemonTrigger} />

      <PageHeader
        eyebrow="New Story"
        title="나만의 이야기 만들기"
        sub="키워드를 고르면 Remon AI가 6,000자 단편소설을 실시간으로 써 드려요"
      />

      {parentBook && (
        <div className="card gen-sequel" role="status">
          <CornerDownRight size={18} aria-hidden="true" />
          <div className="gen-sequel-text">
            <p className="gen-sequel-title">
              <Link to={`/book/${parentBook.id}`}>「{parentBook.title}」</Link>의 다음 이야기를 써요
            </p>
            <p className="gen-sequel-sub">
              인물과 세계는 그대로 이어받아요. 다음 편에서 벌어졌으면 하는 일을 시놉시스에 적어 보세요.
            </p>
          </div>
          <button type="button" className="icon-btn" onClick={cancelSequel} aria-label="이어 쓰기 취소" title="이어 쓰기 취소">
            <X size={16} />
          </button>
        </div>
      )}

      <div className="gen-layout">
      <form id="generate-form" className="generate-form" onSubmit={handleSubmit}>
        <p className="gen-section-title"><span>01</span> 이야기의 씨앗</p>

        <GenerateField label="키워드" hint="최대 4개 · Enter로 추가">
          <KeywordInput
            keywords={keywords}
            inputValue={keywordInput}
            onInputChange={setKeywordInput}
            onAdd={addKeyword}
            onRemove={removeKeyword}
          />
        </GenerateField>

        <GenerateField label="장르">
          <ChipGroup options={GENRE_OPTIONS} isActive={(v) => genre === v} onSelect={setGenre} />
        </GenerateField>

        <p className="gen-section-title"><span>02</span> 분위기와 결말</p>

        <GenerateField label="분위기" hint="최대 2개 선택">
          <ChipGroup options={TONES} isActive={(v) => tones.includes(v)} onSelect={toggleTone} multi />
        </GenerateField>

        <GenerateField label="결말">
          <ChipGroup options={ENDINGS} isActive={(v) => ending === v} onSelect={setEnding} />
        </GenerateField>

        <p className="gen-section-title"><span>03</span> 등장인물 <em>선택</em></p>

        <GenerateField label="주인공 이름" hint="최대 3명 · 비워두면 AI가 결정">
          <NameListInput
            names={protagonistNames}
            onChange={setProtagonistNames}
            max={MAX_PROTAGONISTS}
            minCount={1}
            placeholder="예: 지우, 하늘, Alex"
            addLabel="+ 주인공 추가"
          />
        </GenerateField>

        <GenerateField label="한 줄 시놉시스" hint="이야기의 방향을 직접 제시">
          <textarea
            className="textarea"
            placeholder="예: 기억을 잃은 형사가 자신이 범인임을 깨닫는 이야기"
            value={synopsis}
            onChange={(e) => setSynopsis(e.target.value)}
            maxLength={100}
          />
        </GenerateField>

        <GenerateField label="조연 등장인물" hint="최대 4명">
          <NameListInput
            names={characters}
            onChange={setCharacters}
            max={MAX_CHARACTERS}
            placeholder="조연 이름"
            addLabel="+ 조연 추가"
          />
        </GenerateField>

        <GenerateField label="서술 시점">
          <ChipGroup options={VIEWPOINTS} isActive={(v) => viewpoint === v} onSelect={setViewpoint} />
        </GenerateField>

        <GenerateField label="주인공 성격" hint="최대 3개 · 다시 누르면 해제">
          <ChipGroup options={TRAIT_OPTIONS} isActive={(v) => protagonistTraits.includes(v)} onSelect={toggleTrait} multi />
        </GenerateField>

      </form>

      {/* 오른쪽(모바일은 아래) — 레몬 · 선택 요약 · 만들기 버튼 */}
      <aside className="gen-aside">
        <LemonPanel lemonInfo={lemonInfo} />

        <div className="card gen-summary">
          <p className="bento-label">지금까지 고른 것</p>
          <dl className="gen-summary-list">
            <div><dt>키워드</dt><dd>{keywords.length ? keywords.map((k) => `#${k}`).join(" ") : "아직 없어요"}</dd></div>
            <div><dt>장르</dt><dd>{genre}</dd></div>
            <div><dt>분위기</dt><dd>{tones.map((t) => labelOf(TONES, t)).join(", ")}</dd></div>
            <div><dt>결말</dt><dd>{labelOf(ENDINGS, ending)}</dd></div>
            <div><dt>시점</dt><dd>{viewpoint}</dd></div>
            {protagonistNames.some((n) => n.trim()) && (
              <div><dt>주인공</dt><dd>{protagonistNames.filter((n) => n.trim()).join(", ")}</dd></div>
            )}
          </dl>

          {error && <p className="form-error">{error}</p>}

          <button
            type="submit"
            form="generate-form"
            className="btn btn--primary btn--lg btn--block gen-submit"
            disabled={loading || lemonInfo.lemonCount <= 0}
          >
            <Sparkles size={18} />
            {loading ? "요청 중..." : lemonInfo.lemonCount <= 0 ? "오늘 레몬을 다 썼어요" : "이야기 만들기"}
          </button>
          <p className="gen-submit-hint">레몬 1개를 쓰고, 실패하면 돌려받아요</p>
        </div>
      </aside>
      </div>
    </div>
  );
};

export default GeneratePage;
