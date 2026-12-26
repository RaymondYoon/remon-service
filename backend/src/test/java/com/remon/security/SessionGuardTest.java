package com.remon.security;

import com.remon.user.entity.Role;
import com.remon.user.entity.User;
import com.remon.user.repository.UserRepository;
import jakarta.servlet.FilterChain;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.security.core.context.SecurityContextHolder;

import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class SessionGuardTest {

    private static final String EMAIL = "me@test.com";
    private static final String SECRET = "dGVzdFNlY3JldEtleUZvckp3dFRlc3RpbmdQdXJwb3Nl";

    @Mock private UserRepository userRepository;

    @AfterEach
    void clear() {
        SecurityContextHolder.clearContext();
    }

    private User user() {
        return User.builder().id(1L).email(EMAIL).provider("local").role(Role.USER).build();
    }

    @Test
    @DisplayName("끊기 전 토큰은 통하고, 끊은 뒤에는 예전 세대 토큰이 거절된다")
    void revokeAll() {
        User user = user();
        when(userRepository.findByEmail(EMAIL)).thenReturn(Optional.of(user));
        SessionGuard guard = new SessionGuard(userRepository);

        assertThat(guard.isCurrent(EMAIL, 0)).isTrue();
        guard.revokeAll(EMAIL);

        assertThat(guard.isCurrent(EMAIL, 0)).isFalse();
        assertThat(guard.isCurrent(EMAIL, 1)).isTrue();
    }

    @Test
    @DisplayName("없는 계정·탈퇴한 계정의 토큰은 거절하고, 세대는 기억해 두어 DB 를 매번 읽지 않는다")
    void deletedAccount() {
        when(userRepository.findByEmail(EMAIL)).thenReturn(Optional.of(user()));
        when(userRepository.findByEmail("gone@test.com")).thenReturn(Optional.empty());
        SessionGuard guard = new SessionGuard(userRepository);

        assertThat(guard.isCurrent("gone@test.com", 0)).isFalse();
        assertThat(guard.isCurrent(EMAIL, 0)).isTrue();
        assertThat(guard.isCurrent(EMAIL, 0)).isTrue();
        verify(userRepository, times(1)).findByEmail(EMAIL);

        guard.accountDeleted(EMAIL);
        assertThat(guard.isCurrent(EMAIL, 0)).isFalse();
    }

    @Test
    @DisplayName("필터 - 끊긴 토큰은 로그인하지 않은 요청으로 다룬다")
    void filterRejectsRevokedToken() throws Exception {
        User user = user();
        when(userRepository.findByEmail(EMAIL)).thenReturn(Optional.of(user));
        SessionGuard guard = new SessionGuard(userRepository);
        JwtTokenProvider provider = new JwtTokenProvider(SECRET, 3_600_000);
        JwtAuthenticationFilter filter = new JwtAuthenticationFilter(provider, guard);
        String token = provider.generateToken(EMAIL, "USER", 0);

        MockHttpServletRequest request = new MockHttpServletRequest();
        request.addHeader("Authorization", "Bearer " + token);
        filter.doFilter(request, new MockHttpServletResponse(), mock(FilterChain.class));
        assertThat(SecurityContextHolder.getContext().getAuthentication()).isNotNull();

        SecurityContextHolder.clearContext();
        guard.revokeAll(EMAIL);
        filter.doFilter(request, new MockHttpServletResponse(), mock(FilterChain.class));
        assertThat(SecurityContextHolder.getContext().getAuthentication()).isNull();
    }
}
