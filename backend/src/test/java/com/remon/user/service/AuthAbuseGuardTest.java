package com.remon.user.service;

import com.remon.exception.BusinessException;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class AuthAbuseGuardTest {

    private static final String EMAIL = "victim@test.com";

    @Test
    @DisplayName("같은 IP 가 같은 이메일에 10번 틀리면 막히고, 다른 IP 는 그대로 로그인할 수 있다")
    void loginLockPerIp() {
        AuthAbuseGuard guard = new AuthAbuseGuard(10);
        for (int i = 0; i < AuthAbuseGuard.MAX_FAILURES_PER_IP; i++) {
            guard.checkLogin(EMAIL, "1.1.1.1");
            guard.loginFailed(" Victim@Test.com ", "1.1.1.1");
        }

        assertThatThrownBy(() -> guard.checkLogin(EMAIL, "1.1.1.1")).isInstanceOf(BusinessException.class);
        assertThatCode(() -> guard.checkLogin(EMAIL, "2.2.2.2")).doesNotThrowAnyException();
        assertThatCode(() -> guard.checkLogin("other@test.com", "1.1.1.1")).doesNotThrowAnyException();
    }

    @Test
    @DisplayName("여러 IP 를 돌려 가며 한 이메일에 50번 틀리면 그 이메일은 어디서든 막힌다")
    void loginLockPerEmail() {
        AuthAbuseGuard guard = new AuthAbuseGuard(10);
        for (int i = 0; i < AuthAbuseGuard.MAX_FAILURES_PER_EMAIL; i++) {
            guard.loginFailed(EMAIL, "10.0.0." + i);
        }

        assertThatThrownBy(() -> guard.checkLogin(EMAIL, "9.9.9.9")).isInstanceOf(BusinessException.class);
    }

    @Test
    @DisplayName("로그인에 성공하면 그 IP 의 실패 횟수를 지운다")
    void successResets() {
        AuthAbuseGuard guard = new AuthAbuseGuard(10);
        for (int i = 0; i < AuthAbuseGuard.MAX_FAILURES_PER_IP - 1; i++) guard.loginFailed(EMAIL, "1.1.1.1");
        guard.loginSucceeded(EMAIL, "1.1.1.1");
        guard.loginFailed(EMAIL, "1.1.1.1");

        assertThatCode(() -> guard.checkLogin(EMAIL, "1.1.1.1")).doesNotThrowAnyException();
    }

    @Test
    @DisplayName("같은 IP 에서 하루 가입 수를 넘기면 막힌다")
    void signupCap() {
        AuthAbuseGuard guard = new AuthAbuseGuard(2);
        guard.signupSucceeded("1.1.1.1");
        guard.checkSignup("1.1.1.1");
        guard.signupSucceeded("1.1.1.1");

        assertThatThrownBy(() -> guard.checkSignup("1.1.1.1")).isInstanceOf(BusinessException.class);
        assertThatCode(() -> guard.checkSignup("2.2.2.2")).doesNotThrowAnyException();
    }
}
