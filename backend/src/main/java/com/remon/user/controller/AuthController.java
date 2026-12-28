package com.remon.user.controller;

import com.remon.exception.BusinessException;
import com.remon.exception.ErrorCode;
import com.remon.security.JwtTokenProvider;
import com.remon.user.dto.AccessTokenResponse;
import com.remon.user.dto.LoginResponse;
import com.remon.user.entity.Avatar;
import com.remon.user.service.DemoAccountService;
import org.springframework.beans.factory.annotation.Value;
import com.remon.user.dto.RefreshRequest;
import com.remon.user.entity.RefreshToken;
import com.remon.user.entity.User;
import com.remon.user.service.RefreshTokenService;
import com.remon.user.service.UserService;
import com.remon.user.service.EmailVerificationService;
import com.remon.user.service.PasswordResetService;
import jakarta.validation.constraints.Size;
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
    private final PasswordResetService passwordResetService;
    private final DemoAccountService demoAccountService;
    private final long demoSessionMillis;

    public AuthController(RefreshTokenService refreshTokenService,
                          JwtTokenProvider jwtTokenProvider,
                          UserService userService,
                          EmailVerificationService emailVerificationService,
                          PasswordResetService passwordResetService,
                          DemoAccountService demoAccountService,
                          @Value("${demo.session-minutes:120}") long demoSessionMinutes) {
        this.demoAccountService = demoAccountService;
        this.demoSessionMillis = demoSessionMinutes * 60_000;
        this.passwordResetService = passwordResetService;
        this.refreshTokenService = refreshTokenService;
        this.jwtTokenProvider = jwtTokenProvider;
        this.userService = userService;
        this.emailVerificationService = emailVerificationService;
    }

    /**
     * 체험 계정으로 들어가기 — 가입 없이 로그인한 화면을 둘러본다.
     * 여러 사람이 함께 쓰는 계정이라 리프레시 토큰을 주지 않고(서로의 로그인을 끊지 않게) 액세스 토큰만 조금 길게 준다.
     */
    @PostMapping("/demo")
    public LoginResponse demo() {
        User demo = demoAccountService.enter();
        return LoginResponse.builder()
                .id(demo.getId())
                .email(demo.getEmail())
                .nickname(demo.getNickname())
                .avatar(Avatar.orDefault(demo.getAvatar()))
                .role(demo.getRole().name())
                .accessToken(jwtTokenProvider.generateToken(
                        demo.getEmail(), demo.getRole().name(), demo.getTokenVersion(), demoSessionMillis))
                .build();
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
        if (user.isSuspended()) {
            throw new BusinessException(ErrorCode.ACCOUNT_SUSPENDED, "이용이 정지된 계정입니다.");
        }

        String newAccessToken = jwtTokenProvider.generateToken(user.getEmail(), user.getRole().name(), user.getTokenVersion());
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

    /** 비밀번호 찾기: 인증번호 메일 요청 — 가입하지 않은 이메일이어도 똑같이 204 */
    @PostMapping("/password-reset/code")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void sendPasswordResetCode(@Valid @RequestBody EmailCodeRequest request) {
        passwordResetService.requestCode(request.email());
    }

    /** 비밀번호 찾기: 인증번호가 맞으면 새 비밀번호로 바꾼다 (그 계정의 다른 로그인은 끊긴다) */
    @PostMapping("/password-reset")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void resetPassword(@Valid @RequestBody PasswordResetRequest request) {
        passwordResetService.reset(request.email(), request.code(), request.newPassword());
    }

    public record PasswordResetRequest(
            @NotBlank @Email String email,
            @NotBlank @Size(max = 10) String code,
            @NotBlank @Size(min = 8, max = 72, message = "비밀번호는 8자 이상 72자 이하여야 합니다.") String newPassword) {
    }
}
