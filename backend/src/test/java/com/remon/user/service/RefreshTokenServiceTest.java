package com.remon.user.service;

import com.remon.user.entity.RefreshToken;
import com.remon.user.repository.RefreshTokenRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.time.LocalDateTime;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class RefreshTokenServiceTest {

    private static final String EMAIL = "user@test.com";

    @Mock private RefreshTokenRepository repository;

    private RefreshTokenService service;

    @BeforeEach
    void setUp() {
        service = new RefreshTokenService(repository, 7 * 24 * 60 * 60 * 1000L);
    }

    private RefreshToken token(String value, LocalDateTime expiresAt) {
        return RefreshToken.builder().email(EMAIL).token(value).expiresAt(expiresAt).build();
    }

    @Test
    @DisplayName("리프레시 토큰을 쓰면 새 토큰으로 바뀌고 예전 값이 기록된다")
    void rotate_교체() {
        RefreshToken stored = token("old", LocalDateTime.now().plusDays(1));
        when(repository.findByToken("old")).thenReturn(Optional.of(stored));
        when(repository.save(any())).thenAnswer(inv -> inv.getArgument(0));

        RefreshToken result = service.rotate("old");

        assertThat(result.getToken()).isNotEqualTo("old");
        assertThat(result.getPreviousToken()).isEqualTo("old");
        assertThat(result.getRotatedAt()).isNotNull();
    }

    @Test
    @DisplayName("교체 직후 같은 예전 토큰이 다시 오면 같은 새 토큰을 알려 준다")
    void rotate_허용시간_안() {
        RefreshToken stored = token("old", LocalDateTime.now().plusDays(1));
        stored.rotate("new", LocalDateTime.now().plusDays(7), LocalDateTime.now().minusSeconds(5));
        when(repository.findByToken("old")).thenReturn(Optional.empty());
        when(repository.findByPreviousToken("old")).thenReturn(Optional.of(stored));

        assertThat(service.rotate("old").getToken()).isEqualTo("new");
        verify(repository, never()).deleteByEmail(any());
    }

    @Test
    @DisplayName("이미 교체된 토큰이 한참 뒤에 다시 쓰이면 그 사용자의 토큰을 모두 지운다")
    void rotate_재사용_감지() {
        RefreshToken stored = token("old", LocalDateTime.now().plusDays(1));
        stored.rotate("new", LocalDateTime.now().plusDays(7), LocalDateTime.now().minusMinutes(5));
        when(repository.findByToken("old")).thenReturn(Optional.empty());
        when(repository.findByPreviousToken("old")).thenReturn(Optional.of(stored));

        assertThatThrownBy(() -> service.rotate("old")).isInstanceOf(IllegalStateException.class);
        verify(repository).deleteByEmail(EMAIL);
    }

    @Test
    @DisplayName("만료된 토큰은 거절하고 지운다")
    void rotate_만료() {
        when(repository.findByToken("old")).thenReturn(Optional.of(token("old", LocalDateTime.now().minusMinutes(1))));

        assertThatThrownBy(() -> service.rotate("old")).isInstanceOf(IllegalStateException.class);
        verify(repository).deleteByEmail(EMAIL);
    }

    @Test
    @DisplayName("모르는 토큰·빈 토큰은 거절한다")
    void rotate_모르는_토큰() {
        when(repository.findByToken("nope")).thenReturn(Optional.empty());
        when(repository.findByPreviousToken("nope")).thenReturn(Optional.empty());

        assertThatThrownBy(() -> service.rotate("nope")).isInstanceOf(IllegalStateException.class);
        assertThatThrownBy(() -> service.rotate(" ")).isInstanceOf(IllegalStateException.class);
    }
}
