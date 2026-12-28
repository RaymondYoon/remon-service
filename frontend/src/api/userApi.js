import axiosInstance from "./axiosInstance";

export const registerUser = async (data) => {
  return await axiosInstance.post("/api/users/register", data);
};

export const loginUser = async (data) => {
  return await axiosInstance.post("/api/users/login", data);
};

export const getLemonInfo = async () => {
  return await axiosInstance.get("/api/users/me/lemon");
};

export const updateNickname = async (nickname) => {
  return await axiosInstance.patch("/api/users/me/nickname", { nickname });
};

export const updateAvatar = async (avatar) => {
  return await axiosInstance.patch("/api/users/me/avatar", { avatar });
};

// 체험 계정으로 들어가기 (가입 없이 둘러보기) — 리프레시 토큰 없이 액세스 토큰만 온다
export const demoLogin = async () => axiosInstance.post("/api/auth/demo");

export const getMe = async () => {
  return await axiosInstance.get("/api/users/me");
};

export const exchangeOAuthCode = async (code) =>
  axiosInstance.post('/api/auth/code-exchange', { code });

// 이메일 가입에 인증번호가 필요한지 (서버에 메일 설정이 있을 때만 true)
export const getEmailVerificationRequired = async () =>
  axiosInstance.get("/api/auth/email-verification");

export const requestEmailCode = async (email) =>
  axiosInstance.post("/api/auth/email-code", { email });

// 비밀번호 찾기: 인증번호 메일 요청 (가입하지 않은 이메일이어도 성공으로 응답한다)
export const requestPasswordResetCode = async (email) =>
  axiosInstance.post("/api/auth/password-reset/code", { email });

// 비밀번호 찾기: 인증번호 + 새 비밀번호
export const resetPassword = async ({ email, code, newPassword }) =>
  axiosInstance.post("/api/auth/password-reset", { email, code, newPassword });
