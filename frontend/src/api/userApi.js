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
