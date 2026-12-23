import axios from 'axios';
import { API_BASE_URL, API_TIMEOUT_MS } from '../constants/config';
import { clearAuth, getRefreshToken, getToken, setRefreshToken, setToken } from '../utils/auth';

export const BASE_URL = API_BASE_URL;

const axiosInstance = axios.create({ baseURL: BASE_URL, timeout: API_TIMEOUT_MS });

// 재발급 실패(세션 만료) 시 호출할 콜백 — AuthContext 가 등록해 로그인 화면으로 돌려보낸다.
let sessionExpiredHandler = null;
export const setSessionExpiredHandler = (handler) => {
  sessionExpiredHandler = handler;
};

// 동시에 여러 요청이 401 을 받아도 재발급은 한 번만 수행한다.
let refreshPromise = null;

async function requestNewAccessToken() {
  const refreshToken = await getRefreshToken();
  if (!refreshToken) {
    const error = new Error('리프레시 토큰이 없습니다.');
    error.sessionExpired = true;
    throw error;
  }
  try {
    // 인터셉터를 타지 않도록 기본 axios 로 호출
    const { data } = await axios.post(
      `${BASE_URL}/api/auth/refresh`,
      { refreshToken },
      { timeout: API_TIMEOUT_MS },
    );
    await setToken(data.accessToken);
    // 리프레시 토큰은 쓸 때마다 새 것으로 바뀐다 — 저장하지 않으면 다음 재발급에서 로그아웃된다
    if (data.refreshToken) await setRefreshToken(data.refreshToken);
    return data.accessToken;
  } catch (error) {
    // 서버가 응답했다면 토큰이 거절된 것 — 네트워크 오류는 세션 만료로 보지 않는다.
    if (error.response) error.sessionExpired = true;
    throw error;
  }
}

function refreshAccessToken() {
  if (!refreshPromise) {
    refreshPromise = requestNewAccessToken().finally(() => {
      refreshPromise = null;
    });
  }
  return refreshPromise;
}

axiosInstance.interceptors.request.use(async (config) => {
  const token = await getToken();
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

axiosInstance.interceptors.response.use(
  (response) => response,
  async (error) => {
    const original = error.config;
    // 토큰을 실어 보낸 요청의 401 만 재발급 대상 (로그인 실패 401 등은 그대로 전달)
    const shouldRefresh =
      error.response?.status === 401 && original && !original._retry && !!original.headers?.Authorization;
    if (!shouldRefresh) return Promise.reject(error);

    original._retry = true;
    try {
      const accessToken = await refreshAccessToken();
      original.headers.Authorization = `Bearer ${accessToken}`;
      return axiosInstance(original);
    } catch (refreshError) {
      if (refreshError.sessionExpired) {
        await clearAuth();
        sessionExpiredHandler?.();
      }
      return Promise.reject(error);
    }
  },
);

export default axiosInstance;
