package com.remon.user.service;

import com.remon.logging.MaskingUtil;
import com.remon.user.entity.User;
import com.remon.security.SessionGuard;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;

/**
 * 비밀번호 찾기 — 가입한 이메일로 인증번호를 보내고, 인증번호가 맞으면 새 비밀번호로 바꾼다.
 * 가입하지 않은 이메일이어도 요청은 똑같이 성공으로 응답한다 (가입 여부를 알려 주지 않는다).
 * (인증번호를 틀린 횟수를 예외와 함께 남겨야 하므로 클래스에 @Transactional 을 걸지 않는다)
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class PasswordResetService {

    private final EmailVerificationService emailVerificationService;
    private final UserService userService;
    private final RefreshTokenService refreshTokenService;
    private final SessionGuard sessionGuard;

    public void requestCode(String rawEmail) {
        if (!emailVerificationService.isRequired()) {
            throw new IllegalStateException("지금은 비밀번호 찾기를 사용할 수 없습니다.");
        }
        String email = rawEmail == null ? "" : rawEmail.trim();
        User user = userService.findByEmail(email).orElse(null);
        if (user == null) {
            log.info("비밀번호 찾기 요청 - 가입되지 않은 이메일: {}", MaskingUtil.maskEmail(email));
            return;
        }
        // 체험 계정은 주인이 없는 주소라 메일을 보내지 않는다
        if (user.getRole() == com.remon.user.entity.Role.DEMO) return;
        // 다시 받기 대기 시간 안이면 조용히 넘어간다 (화면은 똑같이 "보냈어요")
        emailVerificationService.sendPasswordResetCode(email, isPasswordless(user));
    }

    public void reset(String rawEmail, String code, String newPassword) {
        String email = rawEmail == null ? "" : rawEmail.trim();
        User user = userService.findByEmail(email).orElse(null);
        if (user == null || isPasswordless(user)) {
            // 요청한 적 없는 이메일과 같은 응답
            throw new IllegalStateException("인증번호를 먼저 요청해 주세요.");
        }
        emailVerificationService.verify(email, code);
        userService.resetPassword(email, newPassword);
        // 다른 기기에 남아 있는 로그인을 끊는다 — 리프레시 토큰과 이미 발급한 액세스 토큰 모두
        refreshTokenService.deleteByEmail(email);
        sessionGuard.revokeAll(email);
        emailVerificationService.consume(email);
    }

    /** 카카오로만 가입해 비밀번호가 없는 계정 */
    private static boolean isPasswordless(User user) {
        return user.getPassword() == null || user.getPassword().isBlank();
    }
}
