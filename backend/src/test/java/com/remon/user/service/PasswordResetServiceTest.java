package com.remon.user.service;

import com.remon.user.entity.Role;
import com.remon.user.entity.User;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InOrder;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyBoolean;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class PasswordResetServiceTest {

    private static final String EMAIL = "me@test.com";

    @Mock private EmailVerificationService emailVerificationService;
    @Mock private UserService userService;
    @Mock private RefreshTokenService refreshTokenService;
    @Mock private com.remon.security.SessionGuard sessionGuard;

    @InjectMocks private PasswordResetService service;

    @BeforeEach
    void setUp() {
        lenient().when(emailVerificationService.isRequired()).thenReturn(true);
    }

    private static User user(String password) {
        return User.builder().id(1L).email(EMAIL).password(password).provider("local").role(Role.USER).build();
    }

    @Test
    @DisplayName("요청 - 가입된 이메일이면 인증번호를 보낸다")
    void requestCode_가입된이메일() {
        when(userService.findByEmail(EMAIL)).thenReturn(Optional.of(user("hash")));

        service.requestCode(" " + EMAIL + " ");

        verify(emailVerificationService).sendPasswordResetCode(EMAIL, false);
    }

    @Test
    @DisplayName("요청 - 가입하지 않은 이메일이어도 오류 없이 끝나고 메일은 보내지 않는다")
    void requestCode_없는이메일() {
        when(userService.findByEmail(EMAIL)).thenReturn(Optional.empty());

        assertThatCode(() -> service.requestCode(EMAIL)).doesNotThrowAnyException();

        verify(emailVerificationService, never()).sendPasswordResetCode(any(), anyBoolean());
    }

    @Test
    @DisplayName("요청 - 카카오로만 가입한 계정에는 인증번호 대신 안내를 보낸다")
    void requestCode_카카오계정() {
        when(userService.findByEmail(EMAIL)).thenReturn(Optional.of(user(null)));

        service.requestCode(EMAIL);

        verify(emailVerificationService).sendPasswordResetCode(EMAIL, true);
    }

    @Test
    @DisplayName("요청 - 메일 설정이 없으면 쓸 수 없다")
    void requestCode_메일설정없음() {
        when(emailVerificationService.isRequired()).thenReturn(false);

        assertThatThrownBy(() -> service.requestCode(EMAIL)).isInstanceOf(IllegalStateException.class);
    }

    @Test
    @DisplayName("재설정 - 인증번호가 맞으면 비밀번호를 바꾸고, 로그인 토큰과 인증번호를 지운다")
    void reset_성공() {
        when(userService.findByEmail(EMAIL)).thenReturn(Optional.of(user("hash")));

        service.reset(EMAIL, "123456", "new-password-1");

        InOrder order = inOrder(emailVerificationService, userService, refreshTokenService);
        order.verify(emailVerificationService).verify(EMAIL, "123456");
        order.verify(userService).resetPassword(EMAIL, "new-password-1");
        order.verify(refreshTokenService).deleteByEmail(EMAIL);
        order.verify(emailVerificationService).consume(EMAIL);
    }

    @Test
    @DisplayName("재설정 - 인증번호가 틀리면 비밀번호를 바꾸지 않는다")
    void reset_틀린번호() {
        when(userService.findByEmail(EMAIL)).thenReturn(Optional.of(user("hash")));
        doThrow(new IllegalStateException("인증번호가 올바르지 않습니다."))
                .when(emailVerificationService).verify(EMAIL, "000000");

        assertThatThrownBy(() -> service.reset(EMAIL, "000000", "new-password-1"))
                .isInstanceOf(IllegalStateException.class);

        verify(userService, never()).resetPassword(any(), any());
        verify(refreshTokenService, never()).deleteByEmail(any());
    }

    @Test
    @DisplayName("재설정 - 가입하지 않은 이메일·카카오로만 가입한 계정은 바꿀 수 없다")
    void reset_대상아님() {
        when(userService.findByEmail(EMAIL)).thenReturn(Optional.empty());
        assertThatThrownBy(() -> service.reset(EMAIL, "123456", "new-password-1"))
                .isInstanceOf(IllegalStateException.class);

        when(userService.findByEmail(EMAIL)).thenReturn(Optional.of(user(null)));
        assertThatThrownBy(() -> service.reset(EMAIL, "123456", "new-password-1"))
                .isInstanceOf(IllegalStateException.class);

        verify(userService, never()).resetPassword(any(), any());
    }
}
