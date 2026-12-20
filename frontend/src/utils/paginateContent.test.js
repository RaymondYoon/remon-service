import { buildPagesByContentBox } from "./paginateContent";

/**
 * jsdom 은 레이아웃을 계산하지 않아 offsetHeight 가 항상 0 이다.
 * 실제 렌더 대신 "문단 하나 = ceil(글자 수 / CHARS_PER_LINE) 줄" 인 가짜 레이아웃을 써서
 * 높이 기반 분할 로직만 검증한다.
 */
const CHARS_PER_LINE = 10;
const LINE_HEIGHT = 20;
const PAGE_HEIGHT = 100; // 한 페이지 = 5줄

const paragraphHeight = (text) => Math.ceil(text.length / CHARS_PER_LINE) * LINE_HEIGHT;
const pageHeight = (page) => page.reduce((sum, para) => sum + paragraphHeight(para), 0);
const normalize = (text) => text.replace(/\s+/g, "");

let offsetHeightSpy;
let container;

beforeEach(() => {
  offsetHeightSpy = jest
    .spyOn(HTMLElement.prototype, "offsetHeight", "get")
    .mockImplementation(function fakeOffsetHeight() {
      return Array.from(this.children).reduce((sum, child) => sum + paragraphHeight(child.textContent), 0);
    });
  container = document.createElement("div");
  Object.defineProperty(container, "clientHeight", { value: PAGE_HEIGHT, configurable: true });
  document.body.appendChild(container);
});

afterEach(() => {
  offsetHeightSpy.mockRestore();
  container.remove();
});

const sentence = (n) => `${"가".repeat(n - 1)}.`;

describe("buildPagesByContentBox", () => {
  test("본문이나 측정 요소가 없으면 빈 배열", () => {
    expect(buildPagesByContentBox("", container)).toEqual([]);
    expect(buildPagesByContentBox(null, container)).toEqual([]);
    expect(buildPagesByContentBox("내용", null)).toEqual([]);
  });

  test("측정 칸 높이가 너무 작으면 분할하지 않는다", () => {
    Object.defineProperty(container, "clientHeight", { value: 10, configurable: true });

    expect(buildPagesByContentBox("내용", container)).toEqual([]);
  });

  test("한 페이지에 들어가는 문단들은 한 페이지로 묶인다", () => {
    const content = [sentence(10), sentence(10), sentence(10)].join("\n\n");

    const pages = buildPagesByContentBox(content, container);

    expect(pages).toHaveLength(1);
    expect(pages[0]).toHaveLength(3);
  });

  test("넘치는 문단은 다음 페이지로 넘어가고 모든 페이지가 높이 안에 들어온다", () => {
    const content = Array.from({ length: 12 }, () => sentence(20)).join("\n\n");

    const pages = buildPagesByContentBox(content, container);

    expect(pages.length).toBeGreaterThan(1);
    pages.forEach((page) => expect(pageHeight(page)).toBeLessThanOrEqual(PAGE_HEIGHT));
  });

  test("분할해도 본문 글자가 빠지거나 중복되지 않는다", () => {
    const paragraphs = Array.from({ length: 8 }, (_, i) =>
      [sentence(12 + i), sentence(25), sentence(7)].join(" ")
    );
    const content = paragraphs.join("\n\n");

    const pages = buildPagesByContentBox(content, container);

    expect(normalize(pages.flat().join(""))).toBe(normalize(content));
  });

  test("문단이 페이지 경계에 걸리면 문장 단위로 나눠 남은 공간을 채운다", () => {
    // 첫 문단 3줄 + 두 번째 문단(2줄짜리 문장 2개) → 첫 문장만 1쪽에 들어간다
    const content = [sentence(30), `${sentence(20)} ${sentence(20)}`].join("\n\n");

    const pages = buildPagesByContentBox(content, container);

    expect(pages).toHaveLength(2);
    expect(pages[0]).toEqual([sentence(30), sentence(20)]);
    expect(pages[1]).toEqual([sentence(20)]);
  });

  test("한 페이지보다 긴 문단은 여러 페이지로 쪼갠다", () => {
    const content = "가".repeat(130); // 13줄 → 최소 3쪽

    const pages = buildPagesByContentBox(content, container);

    expect(pages.length).toBeGreaterThanOrEqual(3);
    pages.forEach((page) => expect(pageHeight(page)).toBeLessThanOrEqual(PAGE_HEIGHT));
    expect(pages.flat().join("")).toBe(content);
  });

  test("마크다운 강조 기호와 구분선을 제거한다", () => {
    const content = "**굵게** 그리고 *기울임*\n\n---\n\n다음 문단";

    const pages = buildPagesByContentBox(content, container);

    expect(pages.flat()).toEqual(["굵게 그리고 기울임", "다음 문단"]);
  });

  test("측정용 요소를 화면에 남기지 않는다", () => {
    buildPagesByContentBox(sentence(10), container);

    expect(container.querySelector(".read-page-probe")).toBeNull();
  });
});
