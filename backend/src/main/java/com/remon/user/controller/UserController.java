package com.remon.user.controller;

import com.remon.exception.BusinessException;
import com.remon.exception.ErrorCode;
import com.remon.follow.repository.FollowRepository;
import com.remon.lemon.dto.LemonResponse;
import com.remon.lemon.service.LemonService;
import com.remon.admin.AdminLoginEvent;
import com.remon.ratelimit.RateLimitFilter;
import com.remon.security.JwtTokenProvider;
import com.remon.security.SessionGuard;
import com.remon.user.entity.Role;
import com.remon.user.service.AuthAbuseGuard;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.context.ApplicationEventPublisher;
import com.remon.user.dto.AvatarRequest;
import com.remon.user.dto.LoginRequest;
import com.remon.user.dto.LoginResponse;
import com.remon.user.dto.MeResponse;
import com.remon.user.dto.NicknameRequest;
import com.remon.user.dto.UserProfileResponse;
import com.remon.user.dto.UserRequest;
import com.remon.user.dto.UserResponse;
import com.remon.user.entity.Avatar;
import com.remon.user.entity.RefreshToken;
import com.remon.user.entity.User;
import com.remon.user.service.EmailVerificationService;
import com.remon.user.service.RefreshTokenService;
import com.remon.user.service.UserService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.NoSuchElementException;

@RestController
@RequestMapping("/api/users")
public class UserController {

    private final UserService userService;
    private final JwtTokenProvider jwtTokenProvider;
    private final RefreshTokenService refreshTokenService;
    private final FollowRepository followRepository;
    private final LemonService lemonService;
    private final EmailVerificationService emailVerificationService;
    private final com.remon.user.service.AccountDeletionService accountDeletionService;
    private final AuthAbuseGuard authAbuseGuard;
    private final SessionGuard sessionGuard;
    private final ApplicationEventPublisher eventPublisher;

    public UserController(UserService userService, JwtTokenProvider jwtTokenProvider,
                          RefreshTokenService refreshTokenService, FollowRepository followRepository,
                          LemonService lemonService, EmailVerificationService emailVerificationService,
                          com.remon.user.service.AccountDeletionService accountDeletionService,
                          AuthAbuseGuard authAbuseGuard, SessionGuard sessionGuard,
                          ApplicationEventPublisher eventPublisher) {
        this.authAbuseGuard = authAbuseGuard;
        this.sessionGuard = sessionGuard;
        this.eventPublisher = eventPublisher;
        this.accountDeletionService = accountDeletionService;
        this.emailVerificationService = emailVerificationService;
        this.userService = userService;
        this.jwtTokenProvider = jwtTokenProvider;
        this.refreshTokenService = refreshTokenService;
        this.followRepository = followRepository;
        this.lemonService = lemonService;
    }

    @PostMapping("/register")
    public UserResponse register(@Valid @RequestBody UserRequest request, HttpServletRequest httpRequest) {
        String ip = clientIp(httpRequest);
        authAbuseGuard.checkSignup(ip);
        // 메일 발송 설정이 있으면 인증번호가 맞아야 가입된다
        boolean verificationRequired = emailVerificationService.isRequired();
        if (verificationRequired) {
            emailVerificationService.verify(request.getEmail(), request.getEmailCode());
        }
        User user = userService.registerUser(
                request.getEmail(),
                request.getPassword(),
                "local",
                null,
                request.getNickname(),
                verificationRequired
        );
        if (verificationRequired) {
            emailVerificationService.consume(request.getEmail());
        }
        authAbuseGuard.signupSucceeded(ip);
        return UserResponse.builder()
                .id(user.getId())
                .email(user.getEmail())
                .nickname(user.getNickname())
                .role(user.getRole())
                .emailVerified(user.isEmailVerified())
                .build();
    }

    @PostMapping("/login")
    public LoginResponse login(@Valid @RequestBody LoginRequest request, HttpServletRequest httpRequest) {
        String ip = clientIp(httpRequest);
        authAbuseGuard.checkLogin(request.getEmail(), ip);
        User user;
        try {
            user = userService.login(request.getEmail(), request.getPassword());
        } catch (IllegalStateException e) {
            authAbuseGuard.loginFailed(request.getEmail(), ip);
            throw e;
        }
        authAbuseGuard.loginSucceeded(request.getEmail(), ip);
        // 비밀번호가 맞을 때만 정지 사실을 알려 준다
        if (user.isSuspended()) {
            throw new BusinessException(ErrorCode.ACCOUNT_SUSPENDED, "이용이 정지된 계정입니다.");
        }
        if (user.getRole() == Role.ADMIN) {
            eventPublisher.publishEvent(new AdminLoginEvent(user.getEmail(), ip));
        }
        String accessToken = jwtTokenProvider.generateToken(user.getEmail(), user.getRole().name(), user.getTokenVersion());
        RefreshToken refreshToken = refreshTokenService.createRefreshToken(user.getEmail());
        return LoginResponse.builder()
                .id(user.getId())
                .email(user.getEmail())
                .nickname(user.getNickname())
                .avatar(Avatar.orDefault(user.getAvatar()))
                .role(user.getRole().name())
                .accessToken(accessToken)
                .refreshToken(refreshToken.getToken())
                .build();
    }

    @PostMapping("/logout")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void logout(Authentication authentication) {
        refreshTokenService.deleteByEmail(authentication.getName());
        // 이미 발급한 액세스 토큰도 바로 끊는다
        sessionGuard.revokeAll(authentication.getName());
    }

    /** RateLimitFilter 가 계산한 클라이언트 IP (없으면 연결 주소) */
    private static String clientIp(HttpServletRequest request) {
        Object ip = request.getAttribute(RateLimitFilter.CLIENT_IP_ATTRIBUTE);
        return ip != null ? ip.toString() : request.getRemoteAddr();
    }

    /** 내 계정 정보 — 비밀번호 등 내부 값은 내보내지 않는다 */
    @GetMapping("/me")
    public MeResponse getMe(Authentication authentication) {
        return MeResponse.from(userService.getByEmail(authentication.getName()));
    }

    /** 예전 클라이언트 호환용 — 본인 이메일만 조회할 수 있다 (새 코드는 /me 사용) */
    @GetMapping("/{email}")
    public MeResponse getUserByEmail(@PathVariable String email, Authentication authentication) {
        if (!email.equalsIgnoreCase(authentication.getName())) {
            throw new BusinessException(ErrorCode.ACCESS_DENIED);
        }
        return MeResponse.from(userService.getByEmail(authentication.getName()));
    }

    /** 전체 유저 목록 — 관리자 전용 (SecurityConfig) */
    @GetMapping
    public List<MeResponse> getAllUsers() {
        return userService.findAll().stream().map(MeResponse::from).toList();
    }

    @DeleteMapping("/me")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteAccount(Authentication authentication) {
        String email = authentication.getName();
        accountDeletionService.delete(email);
    }

    @GetMapping("/me/lemon")
    public LemonResponse getLemon(Authentication authentication) {
        return lemonService.getLemonInfo(authentication.getName());
    }

    @PatchMapping("/me/nickname")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void updateNickname(@Valid @RequestBody NicknameRequest request,
                               Authentication authentication) {
        userService.updateNickname(authentication.getName(), request.getNickname());
    }

    @PatchMapping("/me/avatar")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void updateAvatar(@Valid @RequestBody AvatarRequest request,
                             Authentication authentication) {
        userService.updateAvatar(authentication.getName(), request.getAvatar());
    }

    @GetMapping("/{userId}/profile")
    public UserProfileResponse getUserProfile(@PathVariable Long userId,
                                              Authentication authentication) {
        User target = userService.findById(userId)
                .orElseThrow(() -> new NoSuchElementException("사용자를 찾을 수 없습니다. id=" + userId));
        long followerCount = followRepository.countByFollowingId(userId);
        long followingCount = followRepository.countByFollowerId(userId);
        boolean isFollowing = false;
        if (authentication != null) {
            isFollowing = userService.findByEmail(authentication.getName())
                    .map(me -> followRepository.existsByFollowerIdAndFollowingId(me.getId(), userId))
                    .orElse(false);
        }
        return UserProfileResponse.builder()
                .id(target.getId())
                .nickname(target.getNickname())
                .avatar(Avatar.orDefault(target.getAvatar()))
                .followerCount(followerCount)
                .followingCount(followingCount)
                .following(isFollowing)
                .build();
    }
}
