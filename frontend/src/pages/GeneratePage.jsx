import React, { useState, useEffect, useRef } from "react";
import { useNavigate, useSearchParams, Link } from "react-router-dom";
import { generateBook, getBookById } from "../api/bookApi";
import { getLemonInfo } from "../api/userApi";
import { useBookGeneration } from "../context/BookGenerationContext";
import { useToast } from "../hooks/useToast";
import { Sparkles, CornerDownRight, X, Eraser, Dices, Lock } from "lucide-react";
import { getUser, isDemo } from "../utils/auth";
import LemonSqueeze, { SQUEEZE_MS, prefersReducedMotion } from "../components/LemonSqueeze";
import PageHeader from "../components/ui/PageHeader";
import LemonPanel from "../components/generate/LemonPanel";
import GenerateField from "../components/generate/GenerateField";
import ChipGroup from "../components/generate/ChipGroup";
import KeywordInput from "../components/generate/KeywordInput";
import NameListInput from "../components/generate/NameListInput";
import {
  GENRES, TONES, ENDINGS, VIEWPOINTS, STYLES, PROTAGONIST_TRAITS,
  MAX_KEYWORDS, MAX_TONES, MAX_TRAITS, MAX_PROTAGONISTS, MAX_CHARACTERS,
} from "../components/generate/generateOptions";
import { pickStorySeed } from "../components/generate/storySeeds";
import { getErrorMessage } from "../api/errors";
import "./GeneratePage.css";

const GENRE_OPTIONS = GENRES.map((g) => ({ value: g, label: g }));
const TRAIT_OPTIONS = PROTAGONIST_TRAITS.map((t) => ({ value: t, label: t }));
const labelOf = (options, value) => options.find((o) => o.value === value)?.label ?? value;

// 쓰던 입력은 브라우저에 계정별로 임시 저장한다 (다른 화면에 다녀와도 남아 있게)
const draftKey = () => `remon_generate_draft_${getUser()?.id ?? "anon"}`;
const loadDraft = () => {
  try {
    const draft = JSON.parse(localStorage.getItem(draftKey()) || "null");
    return draft && typeof draft === "object" ? draft : null;
  } catch {
    return null;
  }
};
const strings = (value, max) => (Array.isArray(value) ? value.filter((v) => typeof v === "string").slice(0, max) : null);

const GeneratePage = () => {
  const navigate = useNavigate();
  const { startGeneration } = useBookGeneration();
  const showToast = useToast();
  const [searchParams, setSearchParams] = useSearchParams();
  const sequelOf = searchParams.get("sequelOf");
  const demo = isDemo(); // 체험 계정은 화면만 본다 (서버도 막는다)
  const isSequel = !!sequelOf; // 이어 쓰기: 장르·주인공·시점은 앞 편 그대로, 이번 편에 더할 것만 받는다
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
  const [style, setStyle]                     = useState("PLAIN");
  const [protagonistTraits, setProtagonistTraits] = useState([]);
  const [loading, setLoading]           = useState(false);
  const [error, setError]               = useState("");
  const [lemonTrigger, setLemonTrigger] = useState(0);
  const [lemonInfo, setLemonInfo] = useState({ lemonCount: 3, maxDaily: 3, usedToday: 0 });
  const [draftReady, setDraftReady] = useState(false);

  // 쓰던 입력 불러오기 (이어 쓰기는 앞 편 값으로 채우므로 건너뛴다) — 값은 지금 고를 수 있는 것만 받는다
  useEffect(() => {
    const draft = sequelOf ? null : loadDraft();
    if (draft) {
      const kws = strings(draft.keywords, MAX_KEYWORDS);
      if (kws) setKeywords(kws);
      if (GENRES.includes(draft.genre)) setGenre(draft.genre);
      const ts = strings(draft.tones, MAX_TONES)?.filter((t) => TONES.some((o) => o.value === t));
      if (ts?.length) setTones(ts);
      if (ENDINGS.some((o) => o.value === draft.ending)) setEnding(draft.ending);
      const names = strings(draft.protagonistNames, MAX_PROTAGONISTS);
      if (names?.length) setProtagonistNames(names);
      const chars = strings(draft.characters, MAX_CHARACTERS);
      if (chars) setCharacters(chars);
      if (typeof draft.synopsis === "string") setSynopsis(draft.synopsis.slice(0, 100));
      if (VIEWPOINTS.some((o) => o.value === draft.viewpoint)) setViewpoint(draft.viewpoint);
      if (STYLES.some((o) => o.value === draft.style)) setStyle(draft.style);
      const traits = strings(draft.protagonistTraits, MAX_TRAITS)?.filter((t) => PROTAGONIST_TRAITS.includes(t));
      if (traits) setProtagonistTraits(traits);
    }
    setDraftReady(true);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!draftReady || sequelOf) return;
    try {
      localStorage.setItem(draftKey(), JSON.stringify({
        keywords, genre, tones, ending, protagonistNames, characters, synopsis, viewpoint, style, protagonistTraits,
      }));
    } catch { /* 저장 공간이 없으면 그냥 넘어간다 */ }
  }, [draftReady, sequelOf, keywords, genre, tones, ending, protagonistNames, characters, synopsis, viewpoint, style, protagonistTraits]);

  const hasInput = keywords.length > 0 || synopsis.trim() !== "" || protagonistTraits.length > 0
    || characters.length > 0 || protagonistNames.some((n) => n.trim() !== "");

  // 아이디어 뽑기 — 준비된 이야기 씨앗 하나로 키워드·장르·분위기·결말·성격·시놉시스를 채운다 (이름·조연·시점은 그대로)
  const lastSeed = useRef(null);
  const fillWithSeed = () => {
    const seed = pickStorySeed(lastSeed.current);
    lastSeed.current = seed;
    setKeywordInput(""); setKeywords(seed.keywords); setGenre(seed.genre); setTones(seed.tones);
    setEnding(seed.ending); setProtagonistTraits(seed.traits); setSynopsis(seed.synopsis);
    setError("");
  };

  const clearForm = () => {
    setKeywordInput(""); setKeywords([]); setGenre(GENRES[0]); setTones(["WARM"]); setEnding("HAPPY");
    setProtagonistNames([""]); setCharacters([]); setSynopsis(""); setViewpoint("3인칭"); setProtagonistTraits([]);
    setError("");
    try { localStorage.removeItem(draftKey()); } catch { /* 무시 */ }
  };

  useEffect(() => {
    getLemonInfo()
      .then((res) => setLemonInfo(res.data))
      .catch(() => {});
  }, []);

  // 이어 쓰기: 앞 편의 장르(고정)·분위기·키워드(바꿀 수 있음)를 채워 둔다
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
        if (!active) return;
        showToast("이어 쓸 책을 불러오지 못했어요", "error");
        setSearchParams({}, { replace: true }); // 앞 편 없이 이어 쓰기 화면만 남지 않게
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
    // 레몬 짜는 동작이 끝난 뒤에 집필 화면으로 넘어간다 (움직임 줄이기를 켰으면 기다리지 않는다)
    const squeezed = new Promise((resolve) => setTimeout(resolve, prefersReducedMotion() ? 0 : SQUEEZE_MS));

    const validProtagonistNames = protagonistNames.map((n) => n.trim()).filter(Boolean);
    const validCharacters = characters.map((c) => c.trim()).filter(Boolean);

    try {
      const response = await generateBook({
        keywords: allKeywords,
        genre,
        tone: tones,
        ending,
        // 이어 쓰기에서는 주인공·시점·성격을 보내지 않는다 — 서버가 앞 편을 따르게 한다
        protagonistNames: !isSequel && validProtagonistNames.length > 0 ? validProtagonistNames : null,
        viewpoint: isSequel ? null : viewpoint,
        style: isSequel ? null : style,
        protagonistTrait: !isSequel && protagonistTraits.length > 0 ? protagonistTraits : null,
        synopsis: synopsis.trim() || null,
        characters: validCharacters.length > 0 ? validCharacters : null,
        parentBookId: parentBook ? parentBook.id : null,
      });
      getLemonInfo()
        .then((res) => setLemonInfo(res.data))
        .catch(() => {});
      const bookId = response.data.id;
      try { localStorage.removeItem(draftKey()); } catch { /* 무시 */ }
      setDraftReady(false); // 이동하기 전에 다시 저장되지 않게
      await squeezed; // 짜는 동안에는 "쓰고 있어요" 토스트가 겹쳐 뜨지 않게 그 뒤에 시작한다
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
      <LemonSqueeze trigger={lemonTrigger} />

      <PageHeader
        eyebrow="New Story"
        title={isSequel ? "다음 이야기 만들기" : "나만의 이야기 만들기"}
        sub={isSequel
          ? "앞 편의 인물과 세계를 이어받아, 이번 편에 더할 것만 고르면 돼요"
          : "키워드를 고르면 Remon AI가 6,000자 단편소설을 실시간으로 써 드려요"}
        actions={!loading && (
          <>
            {!isSequel && (
              <button type="button" className="btn btn--ghost btn--sm" onClick={fillWithSeed}>
                <Dices size={15} /> 아이디어 뽑기
              </button>
            )}
            {!isSequel && hasInput && (
              <button type="button" className="btn btn--ghost btn--sm" onClick={clearForm}>
                <Eraser size={15} /> 입력 지우기
              </button>
            )}
          </>
        )}
      />

      {parentBook && (
        <div className="card gen-sequel" role="status">
          <CornerDownRight size={18} aria-hidden="true" />
          <div className="gen-sequel-text">
            <p className="gen-sequel-title">
              <Link to={`/book/${parentBook.id}`}>「{parentBook.title}」</Link>의 다음 이야기를 써요
            </p>
            <p className="gen-sequel-sub">
              장르·주인공·서술 시점은 앞 편 그대로예요. 이번 편에서 벌어질 일과 새로 더할 것만 골라 주세요.
            </p>
          </div>
          <button type="button" className="icon-btn" onClick={cancelSequel} aria-label="이어 쓰기 취소" title="이어 쓰기 취소">
            <X size={16} />
          </button>
        </div>
      )}

      <div className="gen-layout">
      {demo && (
        <div className="gen-demo-note" role="note">
          <p>체험 계정에서는 화면만 둘러볼 수 있어요. 가입하면 하루 2권씩 직접 만들 수 있어요.</p>
          <Link to="/signup" className="btn btn--primary btn--sm">가입하고 만들기</Link>
        </div>
      )}

      <form id="generate-form" className="generate-form" onSubmit={handleSubmit}>
        {isSequel ? (
          <>
            <div className="gen-locked">
              <p className="gen-locked-title"><Lock size={14} aria-hidden="true" /> 앞 편에서 그대로 이어받아요</p>
              <dl className="gen-locked-list">
                <div><dt>장르</dt><dd>{parentBook?.genre || "앞 편 그대로"}</dd></div>
                <div><dt>주인공</dt><dd>앞 편의 인물·말투 그대로</dd></div>
                <div><dt>서술 시점</dt><dd>앞 편 그대로</dd></div>
                <div><dt>문체</dt><dd>앞 편 그대로</dd></div>
              </dl>
            </div>

            <p className="gen-section-title"><span>01</span> 이번 편에 더할 것</p>

            <GenerateField label="이번 편에서 벌어질 일" hint="선택 · 비워두면 AI가 결정">
              <textarea
                className="textarea"
                placeholder="예: 헤어진 두 사람이 1년 뒤 같은 역에서 다시 마주친다"
                value={synopsis}
                onChange={(e) => setSynopsis(e.target.value)}
                maxLength={100}
              />
            </GenerateField>

            <GenerateField label="키워드" hint="앞 편 키워드에서 시작해요 · 바꾸거나 더해도 돼요 (최대 4개)">
              <KeywordInput
                keywords={keywords}
                inputValue={keywordInput}
                onInputChange={setKeywordInput}
                onAdd={addKeyword}
                onRemove={removeKeyword}
              />
            </GenerateField>

            <GenerateField label="새로 등장하는 인물" hint="선택 · 최대 4명">
              <NameListInput
                names={characters}
                onChange={setCharacters}
                max={MAX_CHARACTERS}
                placeholder="새 인물 이름"
                addLabel="+ 인물 추가"
              />
            </GenerateField>

            <p className="gen-section-title"><span>02</span> 분위기와 결말</p>

            <GenerateField label="분위기" hint="앞 편과 같게 시작해요 · 최대 2개">
              <ChipGroup options={TONES} isActive={(v) => tones.includes(v)} onSelect={toggleTone} multi />
            </GenerateField>

            <GenerateField label="결말">
              <ChipGroup options={ENDINGS} isActive={(v) => ending === v} onSelect={setEnding} />
            </GenerateField>
          </>
        ) : (
          <>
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

          <p className="gen-section-title"><span>02</span> 문체 · 분위기와 결말</p>

          <GenerateField label="문체" hint={STYLES.find((o) => o.value === style)?.desc}>
            <ChipGroup options={STYLES} isActive={(v) => style === v} onSelect={setStyle} />
          </GenerateField>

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
          </>
        )}

      </form>

      {/* 오른쪽(모바일은 아래) — 레몬 · 선택 요약 · 만들기 버튼 */}
      <aside className="gen-aside">
        <LemonPanel lemonInfo={lemonInfo} />

        <div className="card gen-summary">
          <p className="bento-label">지금까지 고른 것</p>
          <dl className="gen-summary-list">
            {isSequel && <div><dt>앞 편</dt><dd>{parentBook ? `「${parentBook.title}」` : "불러오는 중..."}</dd></div>}
            <div><dt>키워드</dt><dd>{keywords.length ? keywords.map((k) => `#${k}`).join(" ") : "아직 없어요"}</dd></div>
            <div><dt>장르</dt><dd>{isSequel ? (parentBook?.genre || "앞 편 그대로") : genre}</dd></div>
            <div><dt>분위기</dt><dd>{tones.map((t) => labelOf(TONES, t)).join(", ")}</dd></div>
            <div><dt>결말</dt><dd>{labelOf(ENDINGS, ending)}</dd></div>
            {!isSequel && <div><dt>문체</dt><dd>{labelOf(STYLES, style)}</dd></div>}
            {!isSequel && <div><dt>시점</dt><dd>{viewpoint}</dd></div>}
            {isSequel && characters.some((c) => c.trim()) && (
              <div><dt>새 인물</dt><dd>{characters.filter((c) => c.trim()).join(", ")}</dd></div>
            )}
            {!isSequel && protagonistNames.some((n) => n.trim()) && (
              <div><dt>주인공</dt><dd>{protagonistNames.filter((n) => n.trim()).join(", ")}</dd></div>
            )}
          </dl>

          {error && <p className="form-error">{error}</p>}

          <button
            type="submit"
            form="generate-form"
            className="btn btn--primary btn--lg btn--block gen-submit"
            disabled={demo || loading || lemonInfo.lemonCount <= 0 || (isSequel && !parentBook)}
          >
            <Sparkles size={18} />
            {loading ? "레몬 짜는 중..." : lemonInfo.lemonCount <= 0 ? "오늘 레몬을 다 썼어요" : isSequel ? "레몬 짜서 다음 이야기 만들기" : "레몬 짜서 이야기 만들기"}
          </button>
          <p className="gen-submit-hint">레몬 1개를 쓰고, 실패하면 돌려받아요</p>
        </div>
      </aside>
      </div>
    </div>
  );
};

export default GeneratePage;
