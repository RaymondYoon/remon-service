import axiosInstance from './axiosInstance';

/** → { lemonCount, maxDaily, usedToday } */
export const getLemon = () => axiosInstance.get('/api/users/me/lemon');

export const updateNickname = (nickname) =>
  axiosInstance.patch('/api/users/me/nickname', { nickname });

/** 프로필 캐릭터 변경 — avatar: components/common/Avatar 의 키 */
export const updateAvatar = (avatar) => axiosInstance.patch('/api/users/me/avatar', { avatar });

/** → { id, email, nickname, avatar, role } */
export const getMe = () => axiosInstance.get('/api/users/me');

/** → { id, nickname, avatar, followerCount, followingCount, following } */
export const getUserProfile = (userId) => axiosInstance.get(`/api/users/${userId}/profile`);
