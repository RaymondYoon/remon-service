import axiosInstance from "./axiosInstance";

// 이 책을 이어 쓴 다음 편 목록
export const getSequels = async (id) => {
  return await axiosInstance.get(`/api/books/${id}/sequels`);
};

// 이 책을 읽은 사람에게 권할 책 (최대 3권 — 같은 작가·같은 장르)
export const getRecommendations = async (id) => {
  return await axiosInstance.get(`/api/books/${id}/recommendations`);
};

// 시리즈 — 첫 편부터 이 책까지 이어진 순서
export const getSeries = async (id) => {
  return await axiosInstance.get(`/api/books/${id}/series`);
};

// 시리즈 전체 — 첫 편부터 이어 쓴 모든 편 (각 책의 episode = 몇 번째 편)
export const getFullSeries = async (id) => {
  return await axiosInstance.get(`/api/books/${id}/series/all`);
};

// 한 작가의 공개 책 (최신순)
export const getBooksByAuthor = async (userId) => {
  return await axiosInstance.get(`/api/books/by-author/${userId}`);
};

// 내 책 수정 — { title, content, isPublic } 중 보낸 값만 바뀐다
export const updateBook = async (id, data) => {
  return await axiosInstance.patch(`/api/books/${id}`, data);
};

// 책 단건 조회
export const getBookById = async (id) => {
  return await axiosInstance.get(`/api/books/${id}`);
};

// 내가 좋아요한 책 (인증 필요)
export const getLikedBooks = async () => {
  return await axiosInstance.get("/api/books/liked");
};

// 어드민 전용 — 관리자 화면 숫자 모음
export const getAdminStats = async () => {
  return await axiosInstance.get("/api/admin/stats");
};

// 어드민 전용 — 가입자 목록 (최근 가입한 사람부터 200명, keyword = 이메일·닉네임)
export const getAdminUsers = async (keyword) => {
  return await axiosInstance.get("/api/admin/users", { params: keyword ? { keyword } : {} });
};

// 어드민 전용 — 계정 정지 / 해제
export const suspendUser = async (userId) => {
  return await axiosInstance.post(`/api/admin/users/${userId}/suspend`);
};
export const unsuspendUser = async (userId) => {
  return await axiosInstance.delete(`/api/admin/users/${userId}/suspend`);
};

// 어드민 전용 — 관리자가 한 일 기록 (최근 50개)
export const getAdminAudit = async () => {
  return await axiosInstance.get("/api/admin/audit");
};

/** 관리자: AI 사용량 { gemini, openai } — 각각 { today, week, month: { calls, failures, inputTokens, outputTokens }, dailyLimit, lastError, lastErrorAt, cost(OpenAI 만: { perCallUsd, monthUsd, creditUsd, creditAsOf, remainingUsd }) } */
export const getAdminAiUsage = async () => {
  return await axiosInstance.get("/api/admin/ai-usage");
};

/** 관리자: 최근 만든 책 30권 [{ bookId, title, result(DONE/FAILED), geminiCalls, geminiFailures, openAiCalls, inputTokens, outputTokens, textSeconds, coverSeconds, contentLength, coverSaved, issues[], createdAt }] */
export const getAdminGenerations = async () => {
  return await axiosInstance.get("/api/admin/generations");
};

// 내 서재 조회 (인증 필요)
export const getMyLibrary = async () => {
  return await axiosInstance.get("/api/library");
};

// 내 서재에 책 추가 (인증 필요)
export const addToLibrary = async (bookId) => {
  return await axiosInstance.post("/api/library", { bookId });
};

// 읽기 상태 변경 (인증 필요) — SAVED | READING | DONE
export const updateBookStatus = async (bookId, status) => {
  return await axiosInstance.patch(`/api/library/${bookId}/status`, { status });
};

// 읽기 시작 — SAVED일 때만 READING으로 변경, DONE은 유지 (인증 필요)
export const startReading = async (bookId) => {
  return await axiosInstance.patch(`/api/library/${bookId}/start-reading`);
};

// 서재에서 삭제 (인증 필요)
export const deleteFromLibrary = async (bookId) => {
  return await axiosInstance.delete(`/api/library/${bookId}`);
};

// AI 책 생성 (인증 필요) — 202 즉시 반환, 백그라운드에서 생성 진행
export const generateBook = async (data) => {
  return await axiosInstance.post("/api/books/generate", data);
};

// AI 책 생성 상태 조회 (폴링용) — PENDING | GENERATING | DONE | FAILED
export const getBookGenerationStatus = async (id) => {
  return await axiosInstance.get(`/api/books/${id}/status`);
};

// 현재 읽은 페이지 저장 (인증 필요)
export const savePage = async (bookId, page) => {
  return await axiosInstance.patch(`/api/library/${bookId}/page`, { page });
};

// 마지막 페이지 완독 처리 (인증 필요)
export const markAsDone = async (bookId) => {
  return await axiosInstance.patch(`/api/library/${bookId}/finish`);
};

// 내가 만든 AI 책 목록 조회 (인증 필요)
export const getMyBooks = async () => {
  return await axiosInstance.get("/api/books/my");
};

// 내가 만든 AI 책 삭제 (인증 필요)
export const deleteMyBook = async (bookId) => {
  return await axiosInstance.delete(`/api/books/${bookId}`);
};

// 회원 탈퇴 (인증 필요)
export const deleteAccount = async () => {
  return await axiosInstance.delete("/api/users/me");
};

// 이번 주 인기 책 — 최근 7일의 조회수·좋아요·리뷰 순 (최대 10권, 비로그인 가능)
export const getTrendingBooks = async () => {
  return await axiosInstance.get("/api/books/trending");
};

// 모든 공개 책 목록 — 둘러보기 (비로그인 가능)
export const getExploreBooks = async () => {
  return await axiosInstance.get("/api/books/explore");
};

// 팔로우한 사람들의 책 피드 (인증 필요)
export const getFeedBooks = async () => {
  return await axiosInstance.get("/api/books/feed");
};

// 읽기 시작한 책 ID 목록 (READING + DONE, 인증 필요) — 홈 ✓ 배지용
export const getMyReadingBookIds = async () => {
  return await axiosInstance.get("/api/library/my-reading-book-ids");
};

// 커서 기반 책 목록 조회 (무한 스크롤용)
export const getBooksCursor = async (params = {}) => {
  return await axiosInstance.get("/api/books/cursor", { params });
};

// 어드민 전용 — 책 강제 삭제
export const adminDeleteBook = async (bookId) => {
  return await axiosInstance.delete(`/api/admin/books/${bookId}`);
};

// 어드민 전용 — 책을 비공개로 돌리기 / 다시 공개 (작가만 볼 수 있고, 작가가 공개로 바꿔도 풀리지 않는다)
export const adminHideBook = async (bookId) => {
  return await axiosInstance.post(`/api/admin/books/${bookId}/hide`);
};
export const adminUnhideBook = async (bookId) => {
  return await axiosInstance.delete(`/api/admin/books/${bookId}/hide`);
};

/** 관리자: 비공개로 돌린 책 [{ id, title, author }] */
export const getAdminHiddenBooks = async () => {
  return await axiosInstance.get("/api/admin/books/hidden");
};

// 어드민 전용 — 가입자 닉네임 바꾸기 (책의 작가 이름도 함께 바뀐다)
export const adminChangeNickname = async (userId, nickname) => {
  return await axiosInstance.patch(`/api/admin/users/${userId}/nickname`, { nickname });
};

// 어드민 전용 — 리뷰 강제 삭제
export const adminDeleteReview = async (reviewId) => {
  return await axiosInstance.delete(`/api/admin/reviews/${reviewId}`);
};

// 좋아요 / 취소 (인증 필요) → { liked, likeCount }
export const likeBook = async (bookId) => {
  return await axiosInstance.post(`/api/books/${bookId}/like`);
};
export const unlikeBook = async (bookId) => {
  return await axiosInstance.delete(`/api/books/${bookId}/like`);
};

// 내 책 표지 다시 만들기 (레몬 1개, 202) / 진행 상태 { status: IDLE|RUNNING|DONE|FAILED, coverImageUrl }
export const regenerateCover = async (bookId) => {
  return await axiosInstance.post(`/api/books/${bookId}/cover`);
};
export const getCoverStatus = async (bookId) => {
  return await axiosInstance.get(`/api/books/${bookId}/cover/status`);
};

// 책·리뷰 신고 (인증 필요) — { targetType: "BOOK"|"REVIEW", targetId, reason, detail }
export const reportContent = async (data) => {
  return await axiosInstance.post("/api/reports", data);
};

// 내가 한 신고 내역 (인증 필요)
export const getMyReports = async () => {
  return await axiosInstance.get("/api/reports/my");
};

// 어드민 전용 — 처리 전 신고 목록 / 처리 완료
export const getReports = async () => {
  return await axiosInstance.get("/api/admin/reports");
};
export const resolveReport = async (reportId) => {
  return await axiosInstance.patch(`/api/admin/reports/${reportId}/resolve`);
};
