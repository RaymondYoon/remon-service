import axiosInstance from './axiosInstance';

/** → [{ id, bookId, userId, nickname, rating, content, createdAt }] */
export const getReviews = (bookId) => axiosInstance.get(`/api/books/${bookId}/reviews`);

export const addReview = (bookId, rating, content) =>
  axiosInstance.post(`/api/books/${bookId}/reviews`, { rating, content });
