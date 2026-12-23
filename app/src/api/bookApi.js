import axiosInstance from './axiosInstance';

/** 최신순 커서 목록 → { books, nextCursor, hasMore } */
export const getBooksCursor = ({ keyword, cursor, size } = {}) =>
  axiosInstance.get('/api/books/cursor', { params: { keyword, cursor, size, sort: 'latest' } });

export const getBookById = (id) => axiosInstance.get(`/api/books/${id}`);

/** 이 책을 이어 쓴 다음 편 목록 (작가 닉네임 포함) */
export const getSequels = (id) => axiosInstance.get(`/api/books/${id}/sequels`);

/** 공개 책 전체 (작가 닉네임 포함) */
export const getExploreBooks = () => axiosInstance.get('/api/books/explore');

/** 생성 요청 → 202 + { id } (실제 생성은 비동기, getGenerationStatus 로 폴링) */
export const generateBook = (payload) => axiosInstance.post('/api/books/generate', payload);

/** → { status: PENDING|GENERATING|DONE|FAILED, step: TEXT|IMAGE|DONE|FAILED } */
export const getGenerationStatus = (id) => axiosInstance.get(`/api/books/${id}/status`);
