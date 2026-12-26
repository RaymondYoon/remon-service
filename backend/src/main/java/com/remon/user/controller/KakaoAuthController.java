package com.remon.user.controller;

import com.remon.security.JwtTokenProvider;
import com.remon.user.dto.CodeExchangeRequest;
import com.remon.user.dto.MessageResponse;
import com.remon.user.dto.OAuthTokenResponse;
import com.remon.user.entity.RefreshToken;
import com.remon.user.entity.User;
import com.remon.user.service.KakaoAuthService;
import com.remon.user.service.OAuthCodeService;
import com.remon.user.service.RefreshTokenService;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpHeaders;
import org.springframework.http.ResponseCookie;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.io.IOException;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.util.UUID;

@RestController
@RequestMapping("/api/auth")
public class KakaoAuthController {

    private final KakaoAuthService kakaoAuthService;
    private final JwtTokenProvider jwtTokenProvider;
    private final RefreshTokenService refreshTokenService;
    private final OAuthCodeService oAuthCodeService;

    @Value("${frontend.oauth-callback-url}")
    private String frontendOAuthCallbackUrl;

    public KakaoAuthController(KakaoAuthService kakaoAuthService, JwtTokenProvider jwtTokenProvider,
                               RefreshTokenService refreshTokenService, OAuthCodeService oAuthCodeService) {
        this.kakaoAuthService = kakaoAuthService;
        this.jwtTokenProvider = jwtTokenProvider;
        this.refreshTokenService = refreshTokenService;
        this.oAuthCodeService = oAuthCodeService;
    }

    /**
     * 카카오 로그인 진입점
     * GET /api/auth/kakao
     * → 카카오 인증 페이지로 브라우저 redirect
     */
    @GetMapping("/kakao")
    public void kakaoLogin(HttpServletResponse response) throws IOException {
        // state: 이 브라우저가 시작한 로그인만 콜백에서 받아 준다 (남의 인가 코드를 끼워 넣는 로그인 CSRF 방지)
        String state = UUID.randomUUID().toString();
        response.addHeader(HttpHeaders.SET_COOKIE, stateCookie(state, STATE_COOKIE_SECONDS).toString());
        response.sendRedirect(kakaoAuthService.getAuthorizationUrl(state));
    }

    private static final String STATE_COOKIE = "kakao_oauth_state";
    private static final long STATE_COOKIE_SECONDS = 600;

    private static ResponseCookie stateCookie(String value, long maxAgeSeconds) {
        return ResponseCookie.from(STATE_COOKIE, value)
                .httpOnly(true).secure(true).sameSite("Lax").path("/api/auth/kakao").maxAge(maxAgeSeconds).build();
    }

    private void redirectWithError(HttpServletResponse response, String error) throws IOException {
        response.sendRedirect(frontendOAuthCallbackUrl + "?error=" + error);
    }

    /**
     * 카카오 로그인 콜백
     * GET /api/auth/kakao/callback?code=AUTHORIZATION_CODE
     * → 인가 코드로 JWT 발급 후 단기 코드 생성 → 프론트엔드 /oauth-callback 으로 redirect
     */
    @GetMapping("/kakao/callback")
    public void kakaoCallback(
            @RequestParam(required = false) String code,
            @RequestParam(required = false) String state,
            @CookieValue(name = STATE_COOKIE, required = false) String expectedState,
            HttpServletResponse response
    ) throws IOException {
        response.addHeader(HttpHeaders.SET_COOKIE, stateCookie("", 0).toString());
        if (code == null || code.isBlank()) {
            redirectWithError(response, "cancelled"); // 카카오 화면에서 취소
            return;
        }
        if (state == null || !state.equals(expectedState)) {
            redirectWithError(response, "state");
            return;
        }
        User user;
        try {
            user = kakaoAuthService.processKakaoLogin(code);
        } catch (KakaoAuthService.EmailAlreadyRegisteredException e) {
            redirectWithError(response, "email_exists");
            return;
        }
        if (user.isSuspended()) {
            redirectWithError(response, "suspended");
            return;
        }
        String accessToken = jwtTokenProvider.generateToken(user.getEmail(), user.getRole().name(), user.getTokenVersion());
        RefreshToken refreshToken = refreshTokenService.createRefreshToken(user.getEmail());

        String shortCode = oAuthCodeService.generateCode(user.getEmail(), accessToken, refreshToken.getToken());

        String nickname = URLEncoder.encode(
                user.getNickname() != null ? user.getNickname() : "", StandardCharsets.UTF_8);
        String email = URLEncoder.encode(
                user.getEmail() != null ? user.getEmail() : "", StandardCharsets.UTF_8);

        String redirectUrl = frontendOAuthCallbackUrl
                + "?code=" + shortCode
                + "&nickname=" + nickname
                + "&email=" + email;

        response.sendRedirect(redirectUrl);
    }

    /**
     * 단기 코드 → accessToken + refreshToken 교환
     * POST /api/auth/code-exchange
     * Request Body: { "code": "uuid" }
     * Response: { "accessToken": "...", "refreshToken": "...", "email": "..." }
     */
    @PostMapping("/code-exchange")
    public ResponseEntity<?> codeExchange(@RequestBody CodeExchangeRequest body) {
        String code = body.code();
        if (code == null || code.isBlank()) {
            return ResponseEntity.badRequest().body(new MessageResponse("코드가 필요합니다."));
        }
        try {
            OAuthTokenResponse tokens = oAuthCodeService.exchangeCode(code);
            return ResponseEntity.ok(tokens);
        } catch (IllegalStateException e) {
            return ResponseEntity.badRequest().body(new MessageResponse(e.getMessage()));
        }
    }
}
