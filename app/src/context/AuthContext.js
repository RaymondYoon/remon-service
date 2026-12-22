import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { setSessionExpiredHandler } from '../api/axiosInstance';
import * as authApi from '../api/authApi';
import { getMe } from '../api/userApi';
import { clearAuth, getToken, getUser, saveAuth, saveUser } from '../utils/auth';

export const AUTH_STATUS = {
  CHECKING: 'checking',
  SIGNED_IN: 'signedIn',
  SIGNED_OUT: 'signedOut',
};

const AuthContext = createContext(null);

/**
 * 인증 상태(토큰 유무·로그인 사용자)를 한 곳에서 관리한다.
 * 화면은 AsyncStorage 를 직접 읽지 않고 useAuth() 만 사용한다.
 */
export function AuthProvider({ children }) {
  const [status, setStatus] = useState(AUTH_STATUS.CHECKING);
  const [user, setUser] = useState(null);

  // 앱 시작 시 저장된 세션 복원
  useEffect(() => {
    let active = true;
    Promise.all([getToken(), getUser()])
      .then(([token, storedUser]) => {
        if (!active) return;
        setUser(token ? storedUser : null);
        setStatus(token ? AUTH_STATUS.SIGNED_IN : AUTH_STATUS.SIGNED_OUT);
      })
      .catch(() => {
        if (active) setStatus(AUTH_STATUS.SIGNED_OUT);
      });
    return () => {
      active = false;
    };
  }, []);

  // 토큰 재발급 실패(세션 만료) 시 로그인 화면으로
  useEffect(() => {
    setSessionExpiredHandler(() => {
      setUser(null);
      setStatus(AUTH_STATUS.SIGNED_OUT);
    });
    return () => setSessionExpiredHandler(null);
  }, []);

  const signIn = useCallback(async (email, password) => {
    const { data } = await authApi.login(email, password);
    const nextUser = {
      id: data.id, email: data.email, nickname: data.nickname, role: data.role, avatar: data.avatar ?? null,
    };
    await saveAuth({ accessToken: data.accessToken, refreshToken: data.refreshToken, user: nextUser });
    setUser(nextUser);
    setStatus(AUTH_STATUS.SIGNED_IN);
  }, []);

  const signOut = useCallback(async () => {
    // 서버의 리프레시 토큰 삭제는 실패해도 로컬 로그아웃은 진행한다
    await authApi.logout().catch(() => {});
    await clearAuth();
    setUser(null);
    setStatus(AUTH_STATUS.SIGNED_OUT);
  }, []);

  /** 로컬에 저장된 사용자 정보 일부 갱신 (닉네임 변경 등) */
  const updateUser = useCallback(async (updates) => {
    const stored = (await getUser()) ?? {};
    const nextUser = { ...stored, ...updates };
    await saveUser(nextUser);
    setUser(nextUser);
  }, []);

  // 프로필 캐릭터가 저장돼 있지 않은 예전 세션은 서버에서 한 번 받아 온다
  const needsAvatar = status === AUTH_STATUS.SIGNED_IN && !!user && user.avatar === undefined;
  useEffect(() => {
    if (!needsAvatar) return;
    getMe()
      .then(({ data }) => updateUser({ avatar: data?.avatar ?? null }))
      .catch(() => {});
  }, [needsAvatar, updateUser]);

  const value = useMemo(
    () => ({ status, user, signIn, signOut, updateUser }),
    [status, user, signIn, signOut, updateUser],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth 는 AuthProvider 안에서만 사용할 수 있습니다.');
  return context;
}
