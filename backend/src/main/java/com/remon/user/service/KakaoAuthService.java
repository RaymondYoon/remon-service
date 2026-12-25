package com.remon.user.service;

import com.remon.logging.MaskingUtil;
import com.remon.user.dto.KakaoTokenResponse;
import com.remon.user.dto.KakaoUserInfoResponse;
import com.remon.user.entity.Role;
import com.remon.user.entity.User;
import com.remon.user.repository.UserRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.LinkedMultiValueMap;
import org.springframework.util.MultiValueMap;
import org.springframework.web.client.RestTemplate;

import java.time.LocalDateTime;

@Service
@Transactional
public class KakaoAuthService {

    private static final Logger log = LoggerFactory.getLogger(KakaoAuthService.class);

    private final UserRepository userRepository;
    private final RestTemplate restTemplate = new RestTemplate();

    @Value("${kakao.client-id}")
    private String clientId;

    @Value("${kakao.client-secret:}")
    private String clientSecret;

    @Value("${kakao.redirect-uri}")
    private String redirectUri;

    /**
     * 이 시각보다 먼저 만든 이메일 계정만 카카오 로그인 때 같은 계정으로 연결한다.
     * (예전에는 이메일이 같으면 자동으로 들여보냈다 — 그때부터 쓰던 사람이 로그인하지 못하게 되는 것을 막는다)
     */
    @Value("${kakao.link-accounts-created-before:2026-12-24T00:00:00}")
    private LocalDateTime linkAccountsCreatedBefore;

    public KakaoAuthService(UserRepository userRepository) {
        this.userRepository = userRepository;
    }

    /**
     * 카카오 인증 페이지 URL 반환
     * 프론트에서 GET /api/auth/kakao 로 진입하면 이 URL로 redirect
     */
    public String getAuthorizationUrl(String state) {
        return "https://kauth.kakao.com/oauth/authorize"
                + "?client_id=" + clientId
                + "&redirect_uri=" + redirectUri
                + "&response_type=code"
                + "&state=" + state;
    }

    /** 카카오 계정의 이메일로 이미 이메일 가입한 계정이 있을 때 — 자동으로 합치지 않는다 */
    public static class EmailAlreadyRegisteredException extends RuntimeException {
        public EmailAlreadyRegisteredException() {
            super("이미 이메일로 가입된 계정입니다.");
        }
    }

    /**
     * 인가 코드 → 액세스 토큰 → 사용자 정보 → DB 저장/조회 → User 반환
     */
    public User processKakaoLogin(String code) {
        log.info("카카오 로그인 처리 시작 (code: {}***)", code.length() > 6 ? code.substring(0, 6) : "***");
        String accessToken = getKakaoAccessToken(code);
        log.debug("카카오 액세스 토큰 발급 완료: {}", MaskingUtil.maskToken(accessToken));
        KakaoUserInfoResponse userInfo = getKakaoUserInfo(accessToken);
        User user = findOrCreateUser(userInfo);
        log.info("카카오 로그인 완료: {}", MaskingUtil.maskEmail(user.getEmail()));
        return user;
    }

    private String getKakaoAccessToken(String code) {
        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.APPLICATION_FORM_URLENCODED);

        MultiValueMap<String, String> params = new LinkedMultiValueMap<>();
        params.add("grant_type", "authorization_code");
        params.add("client_id", clientId);
        params.add("redirect_uri", redirectUri);
        params.add("code", code);
        if (clientSecret != null && !clientSecret.isBlank()) {
            params.add("client_secret", clientSecret);
        }

        HttpEntity<MultiValueMap<String, String>> request = new HttpEntity<>(params, headers);
        ResponseEntity<KakaoTokenResponse> response = restTemplate.postForEntity(
                "https://kauth.kakao.com/oauth/token", request, KakaoTokenResponse.class);

        return response.getBody().getAccessToken();
    }

    private KakaoUserInfoResponse getKakaoUserInfo(String accessToken) {
        HttpHeaders headers = new HttpHeaders();
        headers.setBearerAuth(accessToken);

        HttpEntity<Void> request = new HttpEntity<>(headers);
        ResponseEntity<KakaoUserInfoResponse> response = restTemplate.exchange(
                "https://kapi.kakao.com/v2/user/me",
                HttpMethod.GET, request, KakaoUserInfoResponse.class);

        return response.getBody();
    }

    User findOrCreateUser(KakaoUserInfoResponse userInfo) {
        String providerId = String.valueOf(userInfo.getId());

        // 기존 카카오 계정이면 바로 반환
        return userRepository.findByProviderAndProviderId("kakao", providerId)
                .orElseGet(() -> {
                    String email = userInfo.getEmail() != null
                            ? userInfo.getEmail()
                            : "kakao_" + providerId + "@kakao.com";

                    // 같은 이메일로 이미 가입한 계정이 있으면 합치지 않고 알려 준다.
                    // (누가 남의 이메일로 먼저 가입해 두면, 카카오로 들어온 진짜 주인이 그 계정을 쓰게 되는 문제 방지)
                    User existing = userRepository.findByEmail(email).orElse(null);
                    if (existing != null) {
                        if (canLink(existing, userInfo)) {
                            existing.linkKakao(providerId);
                            log.info("기존 이메일 계정에 카카오 연결: {}", MaskingUtil.maskEmail(email));
                            return existing;
                        }
                        throw new EmailAlreadyRegisteredException();
                    }
                    return userRepository.save(User.builder()
                            .email(email)
                            .provider("kakao")
                            .providerId(providerId)
                            .nickname(userInfo.getNickname())
                            .role(Role.USER)
                            .build());
                });
    }

    /**
     * 예전부터 있던 이메일 계정이고, 카카오가 그 이메일을 본인 것으로 확인해 줬을 때만 연결한다.
     * 새로 만든 계정은 합치지 않는다 (남의 이메일로 먼저 가입해 두는 문제 방지).
     */
    private boolean canLink(User existing, KakaoUserInfoResponse userInfo) {
        return userInfo.isEmailVerified()
                && existing.getProviderId() == null
                && existing.getRole() == Role.USER
                && (existing.getCreated_at() == null
                    || existing.getCreated_at().isBefore(linkAccountsCreatedBefore));
    }
}
