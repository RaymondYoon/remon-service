import axiosInstance from "./axiosInstance";

// 작가의 답글 쓰기·고치기 (이 책을 만든 사람만)
export const replyToReview = async (bookId, reviewId, content) => {
  return await axiosInstance.put(`/api/books/${bookId}/reviews/${reviewId}/reply`, { content });
};

// 작가의 답글 삭제
export const deleteReviewReply = async (bookId, reviewId) => {
  return await axiosInstance.delete(`/api/books/${bookId}/reviews/${reviewId}/reply`);
};

// 리뷰 목록 조회 (비로그인 가능)
export const getReviews = async (bookId) => {
  return await axiosInstance.get(`/api/books/${bookId}/reviews`);
};

// 리뷰 작성 (인증 필요)
export const createReview = async (bookId, data) => {
  return await axiosInstance.post(`/api/books/${bookId}/reviews`, data);
};

// 내 리뷰 삭제 (인증 필요)
export const deleteReview = async (bookId, reviewId) => {
  return await axiosInstance.delete(`/api/books/${bookId}/reviews/${reviewId}`);
};
