import axiosInstance from "./axiosInstance";

// 작가 숨기기 — 숨긴 작가의 책·리뷰는 목록에서 빠진다 (모두 인증 필요)

// 내가 숨긴 작가 목록 → [{ userId, nickname, avatar, blockedAt }]
export const getBlockedUsers = async () => {
  return await axiosInstance.get("/api/blocks");
};

export const blockUser = async (userId) => {
  return await axiosInstance.post(`/api/blocks/${userId}`);
};

export const unblockUser = async (userId) => {
  return await axiosInstance.delete(`/api/blocks/${userId}`);
};
