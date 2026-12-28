import { useCallback, useEffect, useRef, useState } from "react";
import { splitSentences } from "../utils/quoteCard";

/** 이 브라우저가 글 읽어 주기(Web Speech)를 지원하는지 */
export const canReadAloud = () =>
  typeof window !== "undefined" && "speechSynthesis" in window && "SpeechSynthesisUtterance" in window;

/** 한국어 목소리를 고른다 (없으면 브라우저 기본 목소리) */
const koreanVoice = () =>
  window.speechSynthesis.getVoices().find((voice) => voice.lang && voice.lang.toLowerCase().startsWith("ko")) || null;

/**
 * 소리로 듣기 — 지금 펼친 쪽을 브라우저 기본 음성으로 읽고, 다 읽으면 onPageEnd 로 다음 쪽을 넘기게 한다.
 * 쪽이 바뀌면(자동이든 직접 넘기든) 새 쪽을 처음부터 읽는다. 추가 비용·외부 서버 없음.
 * 긴 글을 한 번에 맡기면 중간에 끊기는 브라우저가 있어 문장 단위로 나눠 읽는다.
 *
 * @param paragraphs 지금 펼친 쪽의 문단들
 * @param pageKey    쪽이 바뀌었는지 알아보는 값 (쪽 번호)
 * @param isLastPage 마지막 쪽이면 다 읽은 뒤 멈춘다
 * @param onPageEnd  한 쪽을 다 읽었을 때 (다음 쪽으로 넘기기)
 */
const useReadAloud = ({ paragraphs, pageKey, isLastPage, onPageEnd }) => {
  const [reading, setReading] = useState(false);
  // 읽기를 새로 시작하거나 멈출 때마다 올린다 — 취소된 낭독의 "끝났음" 신호를 무시하기 위해
  const runRef = useRef(0);
  const latest = useRef({ paragraphs, isLastPage, onPageEnd });
  latest.current = { paragraphs, isLastPage, onPageEnd };

  const stop = useCallback(() => {
    runRef.current += 1;
    if (canReadAloud()) window.speechSynthesis.cancel();
    setReading(false);
  }, []);

  const speakPage = useCallback(() => {
    const run = ++runRef.current;
    const synth = window.speechSynthesis;
    synth.cancel();
    const sentences = splitSentences(latest.current.paragraphs);
    const finish = () => {
      if (run !== runRef.current) return;
      if (latest.current.isLastPage) { setReading(false); return; }
      latest.current.onPageEnd?.();
    };
    if (sentences.length === 0) { finish(); return; }
    const voice = koreanVoice();
    sentences.forEach((sentence, i) => {
      const utterance = new SpeechSynthesisUtterance(sentence);
      utterance.lang = "ko-KR";
      if (voice) utterance.voice = voice;
      if (i === sentences.length - 1) utterance.onend = finish;
      utterance.onerror = (e) => {
        // 우리가 취소한 것(쪽 넘김·멈춤)은 오류가 아니다
        if (run === runRef.current && e.error !== "canceled" && e.error !== "interrupted") setReading(false);
      };
      synth.speak(utterance);
    });
  }, []);

  const toggle = useCallback(() => {
    if (!canReadAloud()) return;
    if (reading) { stop(); return; }
    setReading(true);
  }, [reading, stop]);

  // 읽는 중에 쪽이 바뀌면 새 쪽을 읽는다 (처음 켤 때도 여기서 시작)
  useEffect(() => {
    if (reading) speakPage();
  }, [reading, pageKey, speakPage]);

  // 화면을 떠나면 멈춘다
  useEffect(() => () => {
    runRef.current += 1;
    if (canReadAloud()) window.speechSynthesis.cancel();
  }, []);

  return { reading, toggle, stop, supported: canReadAloud() };
};

export default useReadAloud;
