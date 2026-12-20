import axiosInstance from './axiosInstance';

export const login = (email, password) =>
  axiosInstance.post('/api/users/login', { email, password });

export const register = (email, password, nickname) =>
  axiosInstance.post('/api/users/register', { email, password, nickname });

export const logout = () => axiosInstance.post('/api/users/logout');
