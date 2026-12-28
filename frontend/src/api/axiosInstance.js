import axios from "axios";
import { clearAuth } from "../utils/auth";

const BASE_URL = process.env.REACT_APP_API_URL || "http://localhost:8080";

const axiosInstance = axios.create({
  baseURL: BASE_URL,
  timeout: 8000,
});

// 요청 인터셉터: 모든 요청에 accessToken 자동 첨부
axiosInstance.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem("accessToken");
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// 재발급도 실패하면 저장된 인증 정보를 지우고 로그인 화면으로 보낸다
const expireSession = () => {
  clearAuth();
  window.location.href = "/login";
};

// 응답 인터셉터: 401 발생 시 refreshToken으로 재발급, 실패 시 로그아웃
let isRefreshing = false;
let failedQueue = [];

const processQueue = (error, token = null) => {
  failedQueue.forEach((prom) => {
    if (error) {
      prom.reject(error);
    } else {
      prom.resolve(token);
    }
  });
  failedQueue = [];
};

axiosInstance.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;

    // 네트워크 에러 또는 타임아웃: 재시도 없이 즉시 에러 반환 + 토스트 이벤트
    if (!error.response) {
      window.dispatchEvent(
        new CustomEvent("api-network-error", {
          detail: "서버 연결 실패. 잠시 후 다시 시도해주세요.",
        })
      );
      return Promise.reject(error);
    }

    // 체험 계정에서 막힌 기능 — 어느 화면에서든 같은 안내를 띄운다
    if (error.response?.status === 403 && error.response?.data?.code === "DEMO_RESTRICTED") {
      window.dispatchEvent(new CustomEvent("api-network-error", { detail: error.response.data.error }));
      return Promise.reject(error);
    }

    if (error.response?.status === 401 && !originalRequest._retry) {
      if (isRefreshing) {
        return new Promise((resolve, reject) => {
          failedQueue.push({ resolve, reject });
        })
          .then((token) => {
            originalRequest.headers.Authorization = `Bearer ${token}`;
            return axiosInstance(originalRequest);
          })
          .catch((err) => Promise.reject(err));
      }

      originalRequest._retry = true;

      const refreshToken = localStorage.getItem("refreshToken");
      if (!refreshToken) {
        expireSession();
        return Promise.reject(error);
      }

      isRefreshing = true;
      try {
        const response = await axios.post(`${BASE_URL}/api/auth/refresh`, {
          refreshToken,
        });
        const newAccessToken = response.data.accessToken || response.data.token;
        localStorage.setItem("accessToken", newAccessToken);
        // 리프레시 토큰은 쓸 때마다 새 것으로 바뀐다 — 저장하지 않으면 다음 재발급에서 로그아웃된다
        if (response.data.refreshToken) {
          localStorage.setItem("refreshToken", response.data.refreshToken);
        }
        originalRequest.headers.Authorization = `Bearer ${newAccessToken}`;
        processQueue(null, newAccessToken);
        return axiosInstance(originalRequest);
      } catch (refreshError) {
        processQueue(refreshError, null);
        expireSession();
        return Promise.reject(refreshError);
      } finally {
        isRefreshing = false;
      }
    }

    return Promise.reject(error);
  }
);

export default axiosInstance;
