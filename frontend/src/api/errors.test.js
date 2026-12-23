import { getErrorMessage } from "./errors";

describe("getErrorMessage", () => {
  test("서버가 보낸 error 를 우선 쓴다", () => {
    expect(getErrorMessage({ response: { data: { error: "레몬이 부족합니다.", message: "x" } } }, "기본")).toBe("레몬이 부족합니다.");
  });

  test("응답이 없으면(네트워크 오류 등) 기본 문구를 쓴다", () => {
    expect(getErrorMessage(new Error("Network Error"), "기본")).toBe("기본");
    expect(getErrorMessage(undefined)).toBe("요청을 처리하지 못했습니다.");
  });
});
