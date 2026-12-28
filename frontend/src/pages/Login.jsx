import React, { useEffect, useState } from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import { MessageCircle, Eye } from "lucide-react";
import useDemoLogin from "../hooks/useDemoLogin";
import AuthLayout from "../components/auth/AuthLayout";
import { loginUser, getEmailVerificationRequired } from "../api/userApi";
import { saveAuth } from "../utils/auth";
import { getErrorMessage } from "../api/errors";

// 백엔드 수동 카카오 OAuth 진입점
// 백엔드가 카카오 인증 URL로 redirect → 카카오 → /api/auth/kakao/callback → 프론트 /oauth-callback
const KAKAO_LOGIN_URL = `${process.env.REACT_APP_API_URL}/api/auth/kakao`;

function Login() {
  const navigate = useNavigate();
  const location = useLocation();
  const from = location.state?.from?.pathname || "/";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  // 비밀번호 찾기는 메일을 보낼 수 있는 서버에서만 된다
  const [canReset, setCanReset] = useState(false);
  const { enter: enterDemo, loading: demoLoading } = useDemoLogin();

  useEffect(() => {
    getEmailVerificationRequired()
      .then((res) => setCanReset(!!res.data?.required))
      .catch(() => {});
  }, []);

  const handleLogin = async (e) => {
    e.preventDefault();
    setError("");

    if (!email || !password) {
      setError("이메일과 비밀번호를 입력해주세요.");
      return;
    }

    setLoading(true);
    try {
      const response = await loginUser({ email, password });
      // JWT 토큰 및 유저 정보 저장
      saveAuth(response.data);
      navigate(from, { replace: true, state: { justLoggedIn: true } });
    } catch (err) {
      const msg = getErrorMessage(err, "이메일 또는 비밀번호가 올바르지 않습니다.");
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  const handleKakaoLogin = () => {
    window.location.href = KAKAO_LOGIN_URL;
  };

  return (
    <AuthLayout
      eyebrow="Welcome back"
      title="로그인"
      sub="오늘의 레몬으로 새 이야기를 만들어 보세요"
      footer={<>계정이 없나요?<Link to="/signup">회원가입</Link></>}
    >
      <form className="auth-form" onSubmit={handleLogin}>
        <input
          className="input"
          type="email"
          placeholder="이메일"
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          disabled={loading}
          aria-label="이메일"
        />
        <input
          className="input"
          type="password"
          placeholder="비밀번호"
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          disabled={loading}
          aria-label="비밀번호"
        />

        {error && <p className="form-error">{error}</p>}

        <button type="submit" className="btn btn--primary btn--lg btn--block" disabled={loading}>
          {loading ? "로그인 중..." : "로그인"}
        </button>
        {canReset && (
          <Link to="/forgot-password" className="auth-forgot">비밀번호를 잊으셨나요?</Link>
        )}
      </form>

      <div className="auth-divider">또는</div>

      <button type="button" className="btn btn--lg btn--block kakao-btn" onClick={handleKakaoLogin}>
        <MessageCircle size={18} fill="currentColor" /> 카카오로 시작하기
      </button>
      <button type="button" className="btn btn--ghost btn--lg btn--block auth-demo" onClick={enterDemo} disabled={demoLoading}>
        <Eye size={18} /> {demoLoading ? "들어가는 중..." : "가입 없이 둘러보기"}
      </button>
    </AuthLayout>
  );
}

export default Login;
