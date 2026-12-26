import React, { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import AuthLayout from "../components/auth/AuthLayout";
import { requestPasswordResetCode, resetPassword } from "../api/userApi";
import { useToast } from "../hooks/useToast";
import { getErrorMessage } from "../api/errors";

const MIN_PASSWORD = 8;
const CODE_LENGTH = 6;
const RESEND_SECONDS = 60;

/** 비밀번호 찾기 — 이메일로 인증번호를 받고, 인증번호와 새 비밀번호를 넣어 바꾼다 */
function ForgotPassword() {
  const navigate = useNavigate();
  const showToast = useToast();

  const [email, setEmail] = useState("");
  const [sentTo, setSentTo] = useState(""); // 인증번호를 보낸 이메일 — 있으면 2단계
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [cooldown, setCooldown] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (cooldown <= 0) return undefined;
    const timer = setTimeout(() => setCooldown((s) => s - 1), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);

  const sendCode = async (e) => {
    e?.preventDefault();
    const target = (sentTo || email).trim();
    if (!target) { setError("이메일을 입력해 주세요."); return; }
    setBusy(true);
    setError("");
    try {
      await requestPasswordResetCode(target);
      setSentTo(target);
      setCooldown(RESEND_SECONDS);
    } catch (err) {
      setError(getErrorMessage(err, "메일을 보내지 못했어요. 잠시 후 다시 시도해 주세요."));
    } finally {
      setBusy(false);
    }
  };

  const tooShort = password.length > 0 && password.length < MIN_PASSWORD;
  const mismatch = confirm.length > 0 && password !== confirm;

  const submit = async (e) => {
    e.preventDefault();
    if (code.trim().length !== CODE_LENGTH) { setError("메일로 받은 인증번호 6자리를 입력해 주세요."); return; }
    if (password.length < MIN_PASSWORD) { setError(`비밀번호는 최소 ${MIN_PASSWORD}자 이상이어야 해요.`); return; }
    if (password !== confirm) { setError("비밀번호가 일치하지 않아요."); return; }
    setBusy(true);
    setError("");
    try {
      await resetPassword({ email: sentTo, code: code.trim(), newPassword: password });
      showToast("비밀번호를 바꿨어요. 새 비밀번호로 로그인해 주세요.", "success");
      navigate("/login");
    } catch (err) {
      setError(getErrorMessage(err, "비밀번호를 바꾸지 못했어요. 다시 시도해 주세요."));
    } finally {
      setBusy(false);
    }
  };

  const footer = <>비밀번호가 기억났나요?<Link to="/login">로그인</Link></>;

  if (!sentTo) {
    return (
      <AuthLayout eyebrow="Reset password" title="비밀번호 찾기" sub="가입한 이메일로 인증번호를 보내 드려요" footer={footer}>
        <form className="auth-form" onSubmit={sendCode}>
          <input
            className="input"
            type="email"
            placeholder="가입한 이메일"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            disabled={busy}
            required
            aria-label="가입한 이메일"
          />
          {error && <p className="form-error" role="alert">{error}</p>}
          <button type="submit" className="btn btn--primary btn--lg btn--block" disabled={busy}>
            {busy ? "보내는 중..." : "인증번호 받기"}
          </button>
          <p className="auth-field-hint">카카오로 가입했다면 비밀번호가 없어요. 로그인 화면에서 "카카오로 시작하기"를 눌러 주세요.</p>
        </form>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout eyebrow="Reset password" title="새 비밀번호" sub="메일로 받은 인증번호와 새 비밀번호를 입력해 주세요" footer={footer}>
      <form className="auth-form" onSubmit={submit}>
        <p className="auth-field-hint">
          <b>{sentTo}</b> 로 가입한 계정이 있으면 메일을 보냈어요. 안 보이면 스팸함도 확인해 주세요. 인증번호는 10분 동안 쓸 수 있어요.
        </p>
        <div className="auth-code-row">
          <input
            className="input"
            type="text"
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={CODE_LENGTH}
            placeholder="인증번호 6자리"
            value={code}
            onChange={(e) => setCode(e.target.value)}
            aria-label="인증번호"
          />
          <button type="button" className="btn btn--secondary" onClick={sendCode} disabled={busy || cooldown > 0}>
            {cooldown > 0 ? `다시 받기 ${cooldown}초` : "다시 받기"}
          </button>
        </div>
        <input
          className="input"
          type="password"
          placeholder="새 비밀번호"
          autoComplete="new-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          aria-label="새 비밀번호"
        />
        <p className={`auth-field-hint${tooShort ? " auth-field-hint--error" : ""}`}>
          비밀번호는 최소 {MIN_PASSWORD}자 이상이어야 해요
        </p>
        <input
          className="input"
          type="password"
          placeholder="새 비밀번호 확인"
          autoComplete="new-password"
          value={confirm}
          onChange={(e) => setConfirm(e.target.value)}
          aria-label="새 비밀번호 확인"
        />
        {mismatch && <p className="auth-field-hint auth-field-hint--error">비밀번호가 일치하지 않아요</p>}

        {error && <p className="form-error" role="alert">{error}</p>}

        <button type="submit" className="btn btn--primary btn--lg btn--block" disabled={busy}>
          {busy ? "바꾸는 중..." : "비밀번호 바꾸기"}
        </button>
        <button type="button" className="btn btn--ghost btn--sm" onClick={() => { setSentTo(""); setCode(""); setError(""); }}>
          다른 이메일로 받기
        </button>
      </form>
    </AuthLayout>
  );
}

export default ForgotPassword;
