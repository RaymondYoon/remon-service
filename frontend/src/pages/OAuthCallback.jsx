import React, { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { saveAuth } from "../utils/auth";
import { exchangeOAuthCode } from "../api/userApi";
import { CircleAlert } from "lucide-react";
import EmptyState from "../components/ui/EmptyState";

/**
 * 카카오 OAuth 콜백 페이지 (단기 코드 교환 방식)
 *
 * 흐름:
 *  1. /login 에서 카카오 버튼 클릭
 *  2. → https://remon-service-production.up.railway.app/api/auth/kakao  (백엔드가 카카오 인증 URL로 redirect)
 *  3. → 카카오 로그인 완료
 *  4. → https://remon-service-production.up.railway.app/api/auth/kakao/callback?code=...  (백엔드 처리)
 *  5. → 백엔드가 단기 코드 발급 후 이 페이지로 redirect
 *       예) https://remon-service.vercel.app/oauth-callback?code=uuid&nickname=홍길동&email=test@kakao.com
 *  6. → 이 페이지가 POST /api/auth/code-exchange 로 단기 코드를 교환하여 accessToken/refreshToken 획득
 *  7. → saveAuth 저장 후 홈으로 이동
 *
 * 실패하면 백엔드가 code 대신 ?error=email_exists|cancelled|state 를 붙여 보낸다.
 */
const FAILED_MESSAGE = "카카오 로그인에 실패했습니다. 다시 시도해주세요.";

// 백엔드가 ?error= 로 알려 주는 실패 이유
const ERROR_MESSAGES = {
  email_exists: "이미 이메일로 가입된 계정이 있어요. 이메일과 비밀번호로 로그인해 주세요.",
  cancelled: "카카오 로그인을 취소했어요.",
  suspended: "이용이 정지된 계정입니다.",
  state: "로그인 요청이 만료됐어요. 처음부터 다시 시도해 주세요.",
};

const OAuthCallback = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [error, setError] = useState("");

  useEffect(() => {
    const code = searchParams.get("code");
    const nickname = searchParams.get("nickname");
    const email = searchParams.get("email");

    const reason = searchParams.get("error");
    if (reason || !code) {
      setError(ERROR_MESSAGES[reason] || FAILED_MESSAGE);
      return;
    }

    exchangeOAuthCode(code)
      .then((res) => {
        const { accessToken, refreshToken, email: resEmail } = res.data;
        saveAuth({
          accessToken,
          refreshToken,
          nickname,
          email: resEmail || email,
        });
        navigate("/", { replace: true, state: { justLoggedIn: true } });
      })
      .catch(() => {
        setError(FAILED_MESSAGE);
      });
  }, [navigate, searchParams]);

  if (error) {
    return (
      <div className="page">
        <EmptyState
          icon={CircleAlert}
          title={error}
          action={<button type="button" className="btn btn--primary" onClick={() => navigate("/login")}>로그인 페이지로</button>}
        />
      </div>
    );
  }

  return (
    <div className="page">
      <EmptyState loading title="카카오 로그인 처리 중..." />
    </div>
  );
};

export default OAuthCallback;
