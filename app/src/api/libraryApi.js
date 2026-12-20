import axiosInstance from './axiosInstance';

/** → [{ id, bookId, title, author, coverImageUrl, genre, status, lastReadPage, savedAt }] */
export const getMyLibrary = () => axiosInstance.get('/api/library');

export const addToLibrary = (bookId) => axiosInstance.post('/api/library', { bookId });

export const startReading = (bookId) => axiosInstance.patch(`/api/library/${bookId}/start-reading`);

export const savePage = (bookId, page) => axiosInstance.patch(`/api/library/${bookId}/page`, { page });

export const markAsDone = (bookId) => axiosInstance.patch(`/api/library/${bookId}/finish`);
