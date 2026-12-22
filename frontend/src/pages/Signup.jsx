import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import AuthLayout from "../components/auth/AuthLayout";
import { registerUser } from "../api/userApi";
import { useToast } from "../hooks/useToast";

const MIN_PASSWORD = 8;

function Signup() {
  const navigate = useNavigate();
  const showToast = useToast();

  const [form, setForm] = useState({
    username: "",
    email: "",
    password: "",
    confirmPassword: "",
  });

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

    const requestBody = {
      email: form.email,
      password: form.password,
      provider: "local",
      providerid: null,
      nickname: form.username,
    };

    try {
      await registerUser(requestBody);
      showToast("회원가입이 완료되었습니다!", "success");
      navigate("/login");
    } catch {
      showToast("회원가입에 실패했습니다. 다시 시도해주세요.", "error");
    }
  };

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

        <button type="submit" className="btn btn--primary btn--lg btn--block">
          가입하기
        </button>
      </form>
    </AuthLayout>
  );
}

export default Signup;
