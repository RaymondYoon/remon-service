import { coverUrl as sizedCover, COVER_WIDTH } from "../../utils/cover";
import React, { useCallback, useEffect, useRef, useState } from "react";
import { ImageIcon, RefreshCw } from "lucide-react";
import DefaultCover from "../DefaultCover";
import { getCoverStatus, regenerateCover } from "../../api/bookApi";
import { getErrorMessage } from "../../api/errors";
import { useToast } from "../../hooks/useToast";

const POLL_MS = 4000;
const MAX_POLLS = 75; // 약 5분

/** 내 책 표지 다시 만들기 — 레몬 1개, 실패하면 돌려받는다 */
const CoverRegenerate = ({ book }) => {
  const [coverUrl, setCoverUrl] = useState(book.coverImageUrl || "");
  const [running, setRunning] = useState(false);
  const [message, setMessage] = useState("");
  const timer = useRef(null);
  const alive = useRef(true);
  const showToast = useToast();

  const poll = useCallback((left) => {
    timer.current = setTimeout(async () => {
      if (!alive.current) return;
      try {
        const { status, coverImageUrl } = (await getCoverStatus(book.id)).data;
        if (!alive.current) return;
        if (status === "RUNNING" && left > 0) { poll(left - 1); return; }
        setRunning(false);
        if (status === "DONE") {
          if (coverImageUrl) setCoverUrl(coverImageUrl);
          setMessage("");
          showToast("새 표지가 완성됐어요.", "success");
        } else if (status === "FAILED") {
          setMessage("표지를 만들지 못했어요. 레몬은 돌려드렸어요.");
        } else {
          setMessage("시간이 오래 걸리고 있어요. 잠시 뒤 책 화면에서 확인해 주세요.");
        }
      } catch {
        if (alive.current && left > 0) poll(left - 1);
      }
    }, POLL_MS);
  }, [book.id, showToast]);

  // 다른 화면에 다녀와도 만들고 있는 중이면 이어서 보여 준다
  useEffect(() => {
    alive.current = true;
    getCoverStatus(book.id)
      .then((res) => {
        if (alive.current && res.data.status === "RUNNING") { setRunning(true); poll(MAX_POLLS); }
      })
      .catch(() => {});
    return () => { alive.current = false; clearTimeout(timer.current); };
  }, [book.id, poll]);

  const start = async () => {
    if (!window.confirm("레몬 1개를 써서 표지를 다시 만들까요? 지금 표지는 새 표지로 바뀌어요.")) return;
    setMessage("");
    setRunning(true);
    try {
      await regenerateCover(book.id);
      poll(MAX_POLLS);
    } catch (err) {
      setRunning(false);
      setMessage(getErrorMessage(err, "표지 만들기를 시작하지 못했습니다."));
    }
  };

  return (
    <section className="card edit-cover" aria-labelledby="edit-cover-title">
      <div className={`edit-cover-frame${running ? " edit-cover-frame--busy" : ""}`}>
        {coverUrl
          ? <img src={sizedCover(coverUrl, COVER_WIDTH.detail)} alt={`${book.title} 표지`} />
          : <DefaultCover title={book.title} genre={book.genre} />}
      </div>
      <div className="edit-cover-body">
        <h2 id="edit-cover-title" className="edit-cover-title"><ImageIcon size={16} /> 표지</h2>
        <p className="field-hint">
          표지가 마음에 들지 않거나 없으면 다시 만들 수 있어요. 레몬 1개를 쓰고, 1~3분쯤 걸려요.
        </p>
        <button type="button" className="btn btn--secondary btn--sm" onClick={start} disabled={running}>
          <RefreshCw size={15} className={running ? "edit-cover-spin" : undefined} />
          {running ? "새 표지를 그리는 중…" : "표지 다시 만들기"}
        </button>
        {message && <p className="form-error" role="status">{message}</p>}
      </div>
    </section>
  );
};

export default CoverRegenerate;
