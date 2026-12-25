package com.remon.user.service;

import com.fasterxml.jackson.databind.DeserializationFeature;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.remon.user.dto.KakaoUserInfoResponse;
import com.remon.user.entity.Role;
import com.remon.user.entity.User;
import com.remon.user.repository.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.test.util.ReflectionTestUtils;

import java.time.LocalDateTime;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

class KakaoAuthServiceTest {

    private static final LocalDateTime CUTOFF = LocalDateTime.of(2026, 12, 24, 0, 0);
    private static final String EMAIL = "reader@test.com";

    private UserRepository userRepository;
    private KakaoAuthService service;

    @BeforeEach
    void setUp() {
        userRepository = mock(UserRepository.class);
        service = new KakaoAuthService(userRepository);
        ReflectionTestUtils.setField(service, "linkAccountsCreatedBefore", CUTOFF);
        when(userRepository.findByProviderAndProviderId("kakao", "777")).thenReturn(Optional.empty());
    }

    private static KakaoUserInfoResponse kakao(boolean verified) throws Exception {
        String json = "{\"id\":777,\"kakao_account\":{\"email\":\"" + EMAIL + "\","
                + "\"is_email_valid\":" + verified + ",\"is_email_verified\":" + verified + "},"
                + "\"properties\":{\"nickname\":\"독자\"}}";
        return new ObjectMapper()
                .configure(DeserializationFeature.FAIL_ON_UNKNOWN_PROPERTIES, false)
                .readValue(json, KakaoUserInfoResponse.class);
    }

    private static User localUser(LocalDateTime createdAt, Role role, String providerId) {
        return User.builder().id(1L).email(EMAIL).password("hash").provider("local")
                .providerId(providerId).role(role).created_at(createdAt).build();
    }

    @Test
    @DisplayName("예전부터 있던 이메일 계정은 카카오로 들어오면 같은 계정에 연결된다")
    void linksOldEmailAccount() throws Exception {
        User old = localUser(CUTOFF.minusDays(30), Role.USER, null);
        when(userRepository.findByEmail(EMAIL)).thenReturn(Optional.of(old));

        User result = service.findOrCreateUser(kakao(true));

        assertThat(result).isSameAs(old);
        assertThat(result.getProvider()).isEqualTo("kakao");
        assertThat(result.getProviderId()).isEqualTo("777");
        assertThat(result.getPassword()).isEqualTo("hash"); // 이메일 로그인도 계속 된다
        verify(userRepository, never()).save(any());
    }

    @Test
    @DisplayName("새로 만든 이메일 계정은 합치지 않는다")
    void doesNotLinkNewAccount() throws Exception {
        when(userRepository.findByEmail(EMAIL))
                .thenReturn(Optional.of(localUser(CUTOFF.plusDays(1), Role.USER, null)));

        assertThatThrownBy(() -> service.findOrCreateUser(kakao(true)))
                .isInstanceOf(KakaoAuthService.EmailAlreadyRegisteredException.class);
    }

    @Test
    @DisplayName("카카오가 이메일을 확인해 주지 않았으면 연결하지 않는다")
    void doesNotLinkUnverifiedEmail() throws Exception {
        when(userRepository.findByEmail(EMAIL))
                .thenReturn(Optional.of(localUser(CUTOFF.minusDays(30), Role.USER, null)));

        assertThatThrownBy(() -> service.findOrCreateUser(kakao(false)))
                .isInstanceOf(KakaoAuthService.EmailAlreadyRegisteredException.class);
    }

    @Test
    @DisplayName("관리자 계정과 이미 다른 카카오에 묶인 계정은 연결하지 않는다")
    void doesNotLinkAdminOrBoundAccount() throws Exception {
        when(userRepository.findByEmail(EMAIL))
                .thenReturn(Optional.of(localUser(CUTOFF.minusDays(30), Role.ADMIN, null)));
        assertThatThrownBy(() -> service.findOrCreateUser(kakao(true)))
                .isInstanceOf(KakaoAuthService.EmailAlreadyRegisteredException.class);

        when(userRepository.findByEmail(EMAIL))
                .thenReturn(Optional.of(localUser(CUTOFF.minusDays(30), Role.USER, "999")));
        assertThatThrownBy(() -> service.findOrCreateUser(kakao(true)))
                .isInstanceOf(KakaoAuthService.EmailAlreadyRegisteredException.class);
    }

    @Test
    @DisplayName("같은 이메일 계정이 없으면 카카오 계정을 새로 만든다")
    void createsNewKakaoAccount() throws Exception {
        when(userRepository.findByEmail(EMAIL)).thenReturn(Optional.empty());
        when(userRepository.save(any(User.class))).thenAnswer(inv -> inv.getArgument(0));

        User result = service.findOrCreateUser(kakao(true));

        assertThat(result.getProvider()).isEqualTo("kakao");
        assertThat(result.getProviderId()).isEqualTo("777");
    }
}
