import React, { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import AuthLayout from "../components/auth/AuthLayout";
import { registerUser, getEmailVerificationRequired, requestEmailCode } from "../api/userApi";
import { useToast } from "../hooks/useToast";
import { getErrorMessage } from "../api/errors";

const MIN_PASSWORD = 8;
const CODE_LENGTH = 6;
const RESEND_SECONDS = 60;


function Signup() {
  const navigate = useNavigate();
  const showToast = useToast();

  const [form, setForm] = useState({
    username: "",
    email: "",
    password: "",
    confirmPassword: "",
    emailCode: "",
  });
  // 서버에 메일 설정이 있을 때만 인증번호 단계를 보여 준다
  const [needsCode, setNeedsCode] = useState(false);
  const [codeSentTo, setCodeSentTo] = useState("");
  const [cooldown, setCooldown] = useState(0);
  const [sending, setSending] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    getEmailVerificationRequired()
      .then((res) => setNeedsCode(!!res.data?.required))
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (cooldown <= 0) return undefined;
    const timer = setTimeout(() => setCooldown((s) => s - 1), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);

  const handleSendCode = async () => {
    const email = form.email.trim();
    if (!email) {
      showToast("이메일을 먼저 입력해 주세요.", "error");
      return;
    }
    setSending(true);
    try {
      await requestEmailCode(email);
      setCodeSentTo(email);
      setCooldown(RESEND_SECONDS);
      showToast("인증번호를 메일로 보냈어요.", "success");
    } catch (err) {
      showToast(getErrorMessage(err, "인증번호를 보내지 못했어요. 잠시 후 다시 시도해 주세요."), "error");
    } finally {
      setSending(false);
    }
  };

  const handleChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (form.password.length < MIN_PASSWORD) {
      return;
    }

    if (form.password !== form.confirmPassword) {
      showToast("비밀번호가 일치하지 않습니다.", "error");
      return;
    }

    if (needsCode && form.emailCode.trim().length !== CODE_LENGTH) {
      showToast("메일로 받은 인증번호 6자리를 입력해 주세요.", "error");
      return;
    }

    const requestBody = {
      email: form.email.trim(),
      password: form.password,
      nickname: form.username.trim(),
      ...(needsCode ? { emailCode: form.emailCode.trim() } : {}),
    };

    setSubmitting(true);
    try {
      await registerUser(requestBody);
      showToast("회원가입이 완료되었습니다!", "success");
      navigate("/login");
    } catch (err) {
      // 이미 가입된 이메일·닉네임, 틀린 인증번호 등은 서버가 이유를 알려 준다
      showToast(getErrorMessage(err, "회원가입에 실패했습니다. 다시 시도해주세요."), "error");
    } finally {
      setSubmitting(false);
    }
  };

  const emailChanged = !!codeSentTo && codeSentTo !== form.email.trim();

  const tooShort = form.password.length > 0 && form.password.length < MIN_PASSWORD;
  const mismatch = form.confirmPassword.length > 0 && form.password !== form.confirmPassword;

  return (
    <AuthLayout
      eyebrow="Join Remon"
      title="회원가입"
      sub="가입하면 매일 레몬 2개로 책을 만들 수 있어요"
      footer={<>이미 계정이 있나요?<Link to="/login">로그인</Link></>}
    >
      <form className="auth-form" onSubmit={handleSubmit}>
        <input
          className="input"
          type="text"
          name="username"
          placeholder="닉네임"
          maxLength={20}
          autoComplete="nickname"
          value={form.username}
          onChange={handleChange}
          required
          aria-label="닉네임"
        />
        <input
          className="input"
          type="email"
          name="email"
          placeholder="이메일"
          autoComplete="email"
          value={form.email}
          onChange={handleChange}
          required
          aria-label="이메일"
        />
        {needsCode && (
          <>
            <div className="auth-code-row">
              <input
                className="input"
                type="text"
                name="emailCode"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={CODE_LENGTH}
                placeholder="인증번호 6자리"
                value={form.emailCode}
                onChange={handleChange}
                aria-label="이메일 인증번호"
              />
              <button
                type="button"
                className="btn btn--secondary"
                onClick={handleSendCode}
                disabled={sending || cooldown > 0}
              >
                {cooldown > 0 ? `다시 받기 ${cooldown}초` : codeSentTo ? "다시 받기" : "인증번호 받기"}
              </button>
            </div>
            <p className={`auth-field-hint${emailChanged ? " auth-field-hint--error" : ""}`}>
              {emailChanged
                ? "이메일을 바꿨어요. 인증번호를 다시 받아 주세요."
                : codeSentTo
                  ? "메일이 안 보이면 스팸함도 확인해 주세요. 인증번호는 10분 동안 쓸 수 있어요."
                  : "이메일로 인증번호를 보내 드려요."}
            </p>
          </>
        )}
        <input
          className="input"
          type="password"
          name="password"
          placeholder="비밀번호"
          autoComplete="new-password"
          value={form.password}
          onChange={handleChange}
          required
          aria-label="비밀번호"
        />
        <p className={`auth-field-hint${tooShort ? " auth-field-hint--error" : ""}`}>
          비밀번호는 최소 {MIN_PASSWORD}자 이상이어야 해요
        </p>
        <input
          className="input"
          type="password"
          name="confirmPassword"
          placeholder="비밀번호 확인"
          autoComplete="new-password"
          value={form.confirmPassword}
          onChange={handleChange}
          required
          aria-label="비밀번호 확인"
        />
        {mismatch && <p className="auth-field-hint auth-field-hint--error">비밀번호가 일치하지 않아요</p>}

        <button type="submit" className="btn btn--primary btn--lg btn--block" disabled={submitting}>
          가입하기
        </button>
      </form>
    </AuthLayout>
  );
}

export default Signup;
