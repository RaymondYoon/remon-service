import { useCallback, useState } from "react";
import { useNavigate } from "react-router-dom";
import { demoLogin } from "../api/userApi";
import { saveAuth } from "../utils/auth";
import { getErrorMessage } from "../api/errors";
import { useToast } from "./useToast";

/**
 * 체험 계정으로 들어가기 — 가입 없이 로그인한 화면(서재·피드·마이페이지)을 둘러본다.
 * 여럿이 함께 쓰는 계정이라 서버가 둘러보기와 내 서재만 허용한다 (나머지는 403 DEMO_RESTRICTED → 토스트).
 */
const useDemoLogin = () => {
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();
  const showToast = useToast();

  const enter = useCallback(async () => {
    setLoading(true);
    try {
      const res = await demoLogin();
      saveAuth(res.data);
      showToast("체험 계정으로 둘러보는 중이에요. 책 만들기·리뷰는 가입하면 쓸 수 있어요.", "success");
      navigate("/", { replace: true, state: { justLoggedIn: true } });
    } catch (err) {
      showToast(getErrorMessage(err, "지금은 체험 계정을 쓸 수 없어요."), "error");
    } finally {
      setLoading(false);
    }
  }, [navigate, showToast]);

  return { enter, loading };
};

export default useDemoLogin;
