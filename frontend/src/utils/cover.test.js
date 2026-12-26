import { coverUrl } from "./cover";

const ORIGINAL = "https://res.cloudinary.com/demo/image/upload/v1798268274/remon-covers/book-102.png";

describe("coverUrl", () => {
  it("Cloudinary 주소에 크기·형식 변환을 넣는다", () => {
    expect(coverUrl(ORIGINAL, 400))
      .toBe("https://res.cloudinary.com/demo/image/upload/f_auto,q_auto,w_400/v1798268274/remon-covers/book-102.png");
  });

  it("이미 변환이 붙은 주소는 그대로 둔다", () => {
    const transformed = coverUrl(ORIGINAL, 400);
    expect(coverUrl(transformed, 720)).toBe(transformed);
  });

  it("다른 곳의 주소나 빈 값은 그대로 돌려준다", () => {
    expect(coverUrl("https://example.com/a.png")).toBe("https://example.com/a.png");
    expect(coverUrl(null)).toBeNull();
    expect(coverUrl("")).toBe("");
  });
});
