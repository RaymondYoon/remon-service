import {
  saveAuth,
  getToken,
  getUser,
  isTokenExpired,
  isLoggedIn,
  isAdmin,
  clearAuth,
  migrateOrClearLegacyAuth,
} from "./auth";

// 서명은 검증하지 않으므로 payload 만 맞는 JWT 모양 문자열이면 충분하다
const makeToken = (payload) => `header.${btoa(JSON.stringify(payload))}.signature`;
const nowSec = () => Math.floor(Date.now() / 1000);
const validToken = (extra = {}) => makeToken({ exp: nowSec() + 600, ...extra });
const expiredToken = () => makeToken({ exp: nowSec() - 10 });

beforeEach(() => localStorage.clear());

describe("saveAuth / getUser", () => {
  test("토큰과 사용자 정보를 분리해서 저장한다", () => {
    saveAuth({ accessToken: "a", refreshToken: "r", id: 7, nickname: "레몬", email: "a@b.c" });

    expect(getToken()).toBe("a");
    expect(localStorage.getItem("refreshToken")).toBe("r");
    expect(getUser()).toEqual({ id: 7, nickname: "레몬", email: "a@b.c" });
  });

  test("user 에는 토큰이 섞여 들어가지 않는다", () => {
    saveAuth({ accessToken: "a", refreshToken: "r", id: 1 });

    expect(localStorage.getItem("user")).not.toContain("accessToken");
  });

  test("저장된 user 가 깨진 JSON 이면 null", () => {
    localStorage.setItem("user", "{broken");

    expect(getUser()).toBeNull();
  });
});

describe("isTokenExpired / isLoggedIn", () => {
  test("토큰이 없으면 만료로 본다", () => {
    expect(isTokenExpired()).toBe(true);
    expect(isLoggedIn()).toBe(false);
  });

  test("유효한 토큰이면 로그인 상태", () => {
    saveAuth({ accessToken: validToken(), id: 1 });

    expect(isTokenExpired()).toBe(false);
    expect(isLoggedIn()).toBe(true);
  });

  test("만료된 토큰이면 로그인 상태가 아니고 저장된 인증 정보를 지운다", () => {
    saveAuth({ accessToken: expiredToken(), refreshToken: "r", id: 1 });

    expect(isLoggedIn()).toBe(false);
    expect(getToken()).toBeNull();
    expect(localStorage.getItem("refreshToken")).toBeNull();
    expect(getUser()).toBeNull();
  });

  test("형식이 잘못된 토큰은 만료로 본다", () => {
    localStorage.setItem("accessToken", "not-a-jwt");

    expect(isTokenExpired()).toBe(true);
  });
});

describe("isAdmin", () => {
  test("role 클레임이 ADMIN 일 때만 true", () => {
    saveAuth({ accessToken: validToken({ role: "ADMIN" }), id: 1 });
    expect(isAdmin()).toBe(true);

    saveAuth({ accessToken: validToken({ role: "USER" }), id: 1 });
    expect(isAdmin()).toBe(false);
  });

  test("토큰이 없거나 잘못됐으면 false", () => {
    expect(isAdmin()).toBe(false);
    localStorage.setItem("accessToken", "broken");
    expect(isAdmin()).toBe(false);
  });
});

describe("migrateOrClearLegacyAuth", () => {
  test("구 형식(user 안에 token)이면 새 형식으로 옮긴다", () => {
    localStorage.setItem("user", JSON.stringify({ token: "legacy", id: 3, nickname: "옛날" }));

    migrateOrClearLegacyAuth();

    expect(getToken()).toBe("legacy");
    expect(getUser()).toEqual({ id: 3, nickname: "옛날", email: "" });
  });

  test("토큰 없는 구 데이터는 지운다", () => {
    localStorage.setItem("user", JSON.stringify({ id: 3 }));

    migrateOrClearLegacyAuth();

    expect(localStorage.getItem("user")).toBeNull();
  });

  test("이미 새 형식이면 건드리지 않는다", () => {
    saveAuth({ accessToken: "a", id: 1, nickname: "n" });
    const before = localStorage.getItem("user");

    migrateOrClearLegacyAuth();

    expect(localStorage.getItem("user")).toBe(before);
    expect(getToken()).toBe("a");
  });
});

test("clearAuth 는 토큰과 사용자 정보를 모두 지운다", () => {
  saveAuth({ accessToken: "a", refreshToken: "r", id: 1 });

  clearAuth();

  expect(getToken()).toBeNull();
  expect(localStorage.getItem("refreshToken")).toBeNull();
  expect(getUser()).toBeNull();
});
