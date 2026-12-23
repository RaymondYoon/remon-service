package com.remon.user.controller;

import com.remon.security.JwtTokenProvider;
import com.remon.user.dto.AccessTokenResponse;
import com.remon.user.dto.RefreshRequest;
import com.remon.user.entity.RefreshToken;
import com.remon.user.entity.User;
import com.remon.user.service.RefreshTokenService;
import com.remon.user.service.UserService;
import com.remon.user.service.EmailVerificationService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;

import java.util.Map;
import org.springframework.web.bind.annotation.*;


@RestController
@RequestMapping("/api/auth")
public class AuthController {

    private final RefreshTokenService refreshTokenService;
    private final JwtTokenProvider jwtTokenProvider;
    private final UserService userService;
    private final EmailVerificationService emailVerificationService;

    public AuthController(RefreshTokenService refreshTokenService,
                          JwtTokenProvider jwtTokenProvider,
                          UserService userService,
                          EmailVerificationService emailVerificationService) {
        this.refreshTokenService = refreshTokenService;
        this.jwtTokenProvider = jwtTokenProvider;
        this.userService = userService;
        this.emailVerificationService = emailVerificationService;
    }

    /**
     * Access Token 재발급
     * POST /api/auth/refresh
     * Body: { "refreshToken": "..." }
     * Response: { "accessToken": "..." }
     */
    @PostMapping("/refresh")
    public ResponseEntity<AccessTokenResponse> refresh(@RequestBody RefreshRequest request) {
        // 리프레시 토큰은 한 번 쓰면 새 것으로 바뀐다 (탈취된 토큰을 오래 쓰지 못하게)
        RefreshToken refreshToken = refreshTokenService.rotate(request.getRefreshToken());

        User user = userService.getByEmail(refreshToken.getEmail());

        String newAccessToken = jwtTokenProvider.generateToken(user.getEmail(), user.getRole().name());
        return ResponseEntity.ok(new AccessTokenResponse(newAccessToken, refreshToken.getToken()));
    }

    /** 이메일 가입에 인증번호가 필요한지 (메일 발송 설정이 있을 때만 true) */
    @GetMapping("/email-verification")
    public Map<String, Boolean> emailVerification() {
        return Map.of("required", emailVerificationService.isRequired());
    }

    /** 가입용 인증번호를 메일로 보낸다 */
    @PostMapping("/email-code")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void sendEmailCode(@Valid @RequestBody EmailCodeRequest request) {
        emailVerificationService.sendCode(request.email());
    }

    public record EmailCodeRequest(@NotBlank @Email String email) {
    }
}
