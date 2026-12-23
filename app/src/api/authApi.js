import axiosInstance from './axiosInstance';

export const login = (email, password) =>
  axiosInstance.post('/api/users/login', { email, password });

export const register = (email, password, nickname, emailCode) =>
  axiosInstance.post('/api/users/register', { email, password, nickname, ...(emailCode ? { emailCode } : {}) });

// 이메일 가입에 인증번호가 필요한지 (서버에 메일 설정이 있을 때만 true)
export const getEmailVerificationRequired = () => axiosInstance.get('/api/auth/email-verification');

export const requestEmailCode = (email) => axiosInstance.post('/api/auth/email-code', { email });

export const logout = () => axiosInstance.post('/api/users/logout');
