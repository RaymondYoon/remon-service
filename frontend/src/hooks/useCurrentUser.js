import { useEffect, useState } from "react";
import { getUser, isLoggedIn, updateStoredUser, USER_CHANGED_EVENT } from "../utils/auth";
import { getUserByEmail } from "../api/userApi";

// 같은 화면에 훅이 여러 개 있어도 서버 조회는 한 번만
let syncing = false;

/**
 * 로그인한 사용자 정보(localStorage)를 상태로 돌려준다. 닉네임·프로필 캐릭터가 바뀌면 바로 반영된다.
 * 카카오 로그인이나 예전 세션처럼 프로필 캐릭터를 받아 온 적이 없으면 서버에서 한 번 가져와 채운다.
 */
const useCurrentUser = () => {
  const [user, setUser] = useState(() => (isLoggedIn() ? getUser() : null));

  useEffect(() => {
    const refresh = () => setUser(isLoggedIn() ? getUser() : null);
    window.addEventListener(USER_CHANGED_EVENT, refresh);
    window.addEventListener("storage", refresh);
    return () => {
      window.removeEventListener(USER_CHANGED_EVENT, refresh);
      window.removeEventListener("storage", refresh);
    };
  }, []);

  const needsSync = Boolean(user?.email) && user.avatar === undefined;
  useEffect(() => {
    if (!needsSync || syncing) return;
    syncing = true;
    getUserByEmail(user.email)
      .then((res) => updateStoredUser({ id: user.id || res.data?.id || null, avatar: res.data?.avatar || "lemon" }))
      .catch(() => {})
      .finally(() => { syncing = false; });
  }, [needsSync]); // eslint-disable-line react-hooks/exhaustive-deps

  return user;
};

export default useCurrentUser;
