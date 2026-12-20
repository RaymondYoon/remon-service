package com.remon.config;

import com.remon.user.entity.Role;
import com.remon.user.entity.User;
import com.remon.user.repository.UserRepository;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;

import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class DataInitializerTest {

    private static final String ADMIN_EMAIL = "admin@remon.com";
    private static final String STRONG_PASSWORD = "a-long-admin-password";

    @Mock private UserRepository userRepository;

    // 테스트 속도를 위해 최소 강도 사용
    private final BCryptPasswordEncoder encoder = new BCryptPasswordEncoder(4);

    private DataInitializer initializer(String password) {
        return new DataInitializer(userRepository, encoder, ADMIN_EMAIL, password);
    }

    private User adminWithPassword(String rawPassword) {
        return User.builder().id(1L).email(ADMIN_EMAIL).password(encoder.encode(rawPassword))
                .provider("local").nickname("관리자").role(Role.ADMIN).build();
    }

    @Test
    @DisplayName("ADMIN_PASSWORD 가 없으면 관리자 계정을 만들지 않는다")
    void 비밀번호_없으면_생성_안함() {
        when(userRepository.findByEmail(ADMIN_EMAIL)).thenReturn(Optional.empty());

        initializer("").run(null);

        verify(userRepository, never()).save(any());
    }

    @Test
    @DisplayName("너무 짧거나 예전 기본값인 비밀번호로는 계정을 만들지 않는다")
    void 약한_비밀번호_거부() {
        when(userRepository.findByEmail(ADMIN_EMAIL)).thenReturn(Optional.empty());

        initializer("short").run(null);
        initializer(DataInitializer.LEGACY_DEFAULT_PASSWORD).run(null);

        verify(userRepository, never()).save(any());
    }

    @Test
    @DisplayName("ADMIN_PASSWORD 가 있으면 그 비밀번호로 ADMIN 계정을 만든다")
    void 계정_생성() {
        when(userRepository.findByEmail(ADMIN_EMAIL)).thenReturn(Optional.empty());

        initializer(STRONG_PASSWORD).run(null);

        ArgumentCaptor<User> saved = ArgumentCaptor.forClass(User.class);
        verify(userRepository).save(saved.capture());
        assertThat(saved.getValue().getRole()).isEqualTo(Role.ADMIN);
        assertThat(encoder.matches(STRONG_PASSWORD, saved.getValue().getPassword())).isTrue();
    }

    @Test
    @DisplayName("기본 비밀번호(admin1234)를 쓰던 기존 계정은 ADMIN_PASSWORD 로 교체된다")
    void 기본_비밀번호_교체() {
        User legacy = adminWithPassword(DataInitializer.LEGACY_DEFAULT_PASSWORD);
        when(userRepository.findByEmail(ADMIN_EMAIL)).thenReturn(Optional.of(legacy));

        initializer(STRONG_PASSWORD).run(null);

        assertThat(encoder.matches(STRONG_PASSWORD, legacy.getPassword())).isTrue();
        assertThat(encoder.matches(DataInitializer.LEGACY_DEFAULT_PASSWORD, legacy.getPassword())).isFalse();
    }

    @Test
    @DisplayName("이미 다른 비밀번호로 바꾼 관리자 계정은 건드리지 않는다")
    void 변경된_비밀번호_유지() {
        User changed = adminWithPassword("already-changed-password");
        String before = changed.getPassword();
        when(userRepository.findByEmail(ADMIN_EMAIL)).thenReturn(Optional.of(changed));

        initializer(STRONG_PASSWORD).run(null);

        assertThat(changed.getPassword()).isEqualTo(before);
        verify(userRepository, never()).save(any());
    }
}
