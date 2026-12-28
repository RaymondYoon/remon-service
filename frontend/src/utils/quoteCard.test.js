import { splitSentences, wrapText, quoteFontSize } from "./quoteCard";

describe("splitSentences", () => {
  test("마침표·물음표·느낌표에서 나누고 닫는 따옴표는 앞 문장에 붙인다", () => {
    expect(splitSentences(["비가 왔다. “우산 있어?” 그가 물었다!", "끝"])).toEqual([
      "비가 왔다.",
      "“우산 있어?”",
      "그가 물었다!",
      "끝",
    ]);
  });

  test("말줄임표와 빈 문단", () => {
    expect(splitSentences(["그러니까…… 아니야.", "", null])).toEqual(["그러니까……", "아니야."]);
  });
});

describe("wrapText", () => {
  const measure = (t) => t.length * 10;

  test("띄어쓰기에서 먼저 끊는다", () => {
    expect(wrapText("가나다 라마바 사아자", 70, measure)).toEqual(["가나다 라마바", "사아자"]);
  });

  test("폭보다 긴 낱말은 글자 단위로 끊는다", () => {
    expect(wrapText("가나다라마바사", 30, measure)).toEqual(["가나다", "라마바", "사"]);
  });

  test("빈 글", () => {
    expect(wrapText("", 100, measure)).toEqual([]);
  });
});

test("quoteFontSize - 길수록 작게", () => {
  expect(quoteFontSize(10)).toBeGreaterThan(quoteFontSize(60));
  expect(quoteFontSize(60)).toBeGreaterThan(quoteFontSize(150));
});
