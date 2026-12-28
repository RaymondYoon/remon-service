import { renderHook, act } from "@testing-library/react";
import useReadAloud from "./useReadAloud";

describe("useReadAloud", () => {
  let spoken;
  let cancel;

  beforeEach(() => {
    spoken = [];
    cancel = jest.fn();
    window.SpeechSynthesisUtterance = function Utterance(text) { this.text = text; };
    window.speechSynthesis = { speak: (u) => spoken.push(u), cancel, getVoices: () => [] };
  });

  afterEach(() => {
    delete window.speechSynthesis;
    delete window.SpeechSynthesisUtterance;
  });

  const setup = (props) =>
    renderHook((p) => useReadAloud(p), {
      initialProps: { paragraphs: ["첫 문장. 둘째 문장!"], pageKey: 0, isLastPage: false, onPageEnd: jest.fn(), ...props },
    });

  test("켜면 지금 쪽을 문장 단위로 읽고, 다 읽으면 다음 쪽으로 넘기게 한다", () => {
    const onPageEnd = jest.fn();
    const { result } = setup({ onPageEnd });

    act(() => result.current.toggle());
    expect(result.current.reading).toBe(true);
    expect(spoken.map((u) => u.text)).toEqual(["첫 문장.", "둘째 문장!"]);
    expect(spoken[0].lang).toBe("ko-KR");

    act(() => spoken[1].onend());
    expect(onPageEnd).toHaveBeenCalledTimes(1);
  });

  test("쪽이 바뀌면 새 쪽을 읽고, 앞 쪽 낭독의 끝 신호는 무시한다", () => {
    const onPageEnd = jest.fn();
    const { result, rerender } = setup({ onPageEnd });
    act(() => result.current.toggle());
    const oldLast = spoken[1];

    rerender({ paragraphs: ["다음 쪽 문장."], pageKey: 2, isLastPage: true, onPageEnd });
    expect(spoken[spoken.length - 1].text).toBe("다음 쪽 문장.");

    act(() => oldLast.onend());
    expect(onPageEnd).not.toHaveBeenCalled();

    // 마지막 쪽을 다 읽으면 넘기지 않고 멈춘다
    act(() => spoken[spoken.length - 1].onend());
    expect(onPageEnd).not.toHaveBeenCalled();
    expect(result.current.reading).toBe(false);
  });

  test("다시 누르면 멈춘다", () => {
    const { result } = setup();
    act(() => result.current.toggle());
    act(() => result.current.toggle());
    expect(result.current.reading).toBe(false);
    expect(cancel).toHaveBeenCalled();
  });
});
