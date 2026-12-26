package com.remon.user.service;

import com.remon.user.entity.EmailVerification;
import com.remon.user.entity.Role;
import com.remon.user.entity.User;
import com.remon.user.repository.EmailVerificationRepository;
import com.remon.user.repository.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.time.LocalDateTime;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.lenient;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class EmailVerificationServiceTest {

    private static final String EMAIL = "new@test.com";

    @Mock private EmailVerificationRepository repository;
    @Mock private UserRepository userRepository;
    @Mock private VerificationMailSender mailSender;

    private EmailVerificationService service;

    @BeforeEach
    void setUp() {
        service = new EmailVerificationService(repository, userRepository, mailSender);
        lenient().when(mailSender.isConfigured()).thenReturn(true);
    }

    /** 인증번호를 보내고, 저장된 행과 메일로 나간 번호를 돌려준다 */
    private Object[] send() {
        when(userRepository.findByEmail(EMAIL)).thenReturn(Optional.empty());
        when(repository.findByEmail(EMAIL)).thenReturn(Optional.empty());
        service.sendCode(EMAIL);
        ArgumentCaptor<EmailVerification> saved = ArgumentCaptor.forClass(EmailVerification.class);
        ArgumentCaptor<String> code = ArgumentCaptor.forClass(String.class);
        verify(repository).save(saved.capture());
        verify(mailSender).sendCode(eq(EMAIL), code.capture(), anyInt());
        return new Object[]{saved.getValue(), code.getValue()};
    }

    @Test
    @DisplayName("인증번호는 6자리이고 해시로만 저장된다")
    void sendCode_저장() {
        Object[] sent = send();
        EmailVerification saved = (EmailVerification) sent[0];
        String code = (String) sent[1];

        assertThat(code).matches("\\d{6}");
        assertThat(saved.getCodeHash()).hasSize(64).doesNotContain(code);
        assertThat(saved.getExpiresAt()).isAfter(LocalDateTime.now());
    }

    @Test
    @DisplayName("보낸 번호로 확인하면 통과하고, 다른 번호는 횟수가 올라가며 거절된다")
    void verify_확인() {
        Object[] sent = send();
        EmailVerification saved = (EmailVerification) sent[0];
        String code = (String) sent[1];
        when(repository.findByEmail(EMAIL)).thenReturn(Optional.of(saved));

        assertThatCode(() -> service.verify(EMAIL, " " + code + " ")).doesNotThrowAnyException();

        String wrong = code.equals("000000") ? "111111" : "000000";
        assertThatThrownBy(() -> service.verify(EMAIL, wrong))
                .isInstanceOf(IllegalStateException.class).hasMessageContaining("올바르지");
        assertThat(saved.getAttempts()).isEqualTo(1);
    }

    @Test
    @DisplayName("5번 틀리면 맞는 번호도 받지 않고 다시 요청하게 한다")
    void verify_횟수_초과() {
        Object[] sent = send();
        EmailVerification saved = (EmailVerification) sent[0];
        when(repository.findByEmail(EMAIL)).thenReturn(Optional.of(saved));
        for (int i = 0; i < EmailVerificationService.MAX_ATTEMPTS; i++) {
            saved.countAttempt();
        }

        assertThatThrownBy(() -> service.verify(EMAIL, (String) sent[1]))
                .isInstanceOf(IllegalStateException.class).hasMessageContaining("여러 번");
        verify(repository).delete(saved);
    }

    @Test
    @DisplayName("만료된 번호·요청한 적 없는 이메일은 거절한다")
    void verify_만료() {
        EmailVerification expired = EmailVerification.builder().email(EMAIL).codeHash("x")
                .expiresAt(LocalDateTime.now().minusMinutes(1)).sentAt(LocalDateTime.now().minusMinutes(11)).build();
        when(repository.findByEmail(EMAIL)).thenReturn(Optional.of(expired));
        assertThatThrownBy(() -> service.verify(EMAIL, "123456")).hasMessageContaining("만료");

        when(repository.findByEmail(EMAIL)).thenReturn(Optional.empty());
        assertThatThrownBy(() -> service.verify(EMAIL, "123456")).hasMessageContaining("먼저 요청");
    }

    @Test
    @DisplayName("1분 안에 다시 요청하면 보내지 않는다")
    void sendCode_재요청_제한() {
        EmailVerification recent = EmailVerification.builder().email(EMAIL).codeHash("x")
                .expiresAt(LocalDateTime.now().plusMinutes(9)).sentAt(LocalDateTime.now().minusSeconds(10)).build();
        when(userRepository.findByEmail(EMAIL)).thenReturn(Optional.empty());
        when(repository.findByEmail(EMAIL)).thenReturn(Optional.of(recent));

        assertThatThrownBy(() -> service.sendCode(EMAIL)).hasMessageContaining("잠시 뒤");
        verify(mailSender, never()).sendCode(any(), any(), anyInt());
    }

    @Test
    @DisplayName("이미 가입된 이메일이어도 똑같이 성공으로 끝나고, 인증번호 대신 안내 메일을 한 번만 보낸다")
    void sendCode_가입된_이메일() {
        User kakao = User.builder().email(EMAIL).provider("kakao").providerId("1").nickname("k").role(Role.USER).build();
        when(userRepository.findByEmail(EMAIL)).thenReturn(Optional.of(kakao));

        service.sendCode(EMAIL);
        service.sendCode(EMAIL);

        verify(mailSender, org.mockito.Mockito.times(1)).sendAlreadyRegisteredNotice(EMAIL, true);
        verify(mailSender, never()).sendCode(any(), any(), anyInt());
        verify(repository, never()).save(any());
    }

    @Test
    @DisplayName("메일 설정이 없으면 인증을 쓰지 않는다")
    void sendCode_설정_없음() {
        when(mailSender.isConfigured()).thenReturn(false);

        assertThat(service.isRequired()).isFalse();
        assertThatThrownBy(() -> service.sendCode(EMAIL)).isInstanceOf(IllegalStateException.class);
    }
}
