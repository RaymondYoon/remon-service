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
