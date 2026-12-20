import axiosInstance from './axiosInstance';

/** → { lemonCount, maxDaily, usedToday } */
export const getLemon = () => axiosInstance.get('/api/users/me/lemon');

export const updateNickname = (nickname) =>
  axiosInstance.patch('/api/users/me/nickname', { nickname });

/** → { id, nickname, followerCount, followingCount, following } */
export const getUserProfile = (userId) => axiosInstance.get(`/api/users/${userId}/profile`);
