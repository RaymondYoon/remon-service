package com.remon.admin;

import com.remon.exception.UserNotFoundException;
import com.remon.security.SessionGuard;
import com.remon.user.entity.Role;
import com.remon.user.entity.User;
import com.remon.user.repository.UserRepository;
import com.remon.user.service.RefreshTokenService;
import lombok.RequiredArgsConstructor;
import org.springframework.cache.annotation.CacheEvict;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** 관리자의 계정 정지·해제 — 정지하면 로그인이 막히고 이미 로그인된 기기도 바로 끊긴다 (책·리뷰는 지우지 않지만 책은 목록에서 빠진다) */
@Service
@RequiredArgsConstructor
public class AdminUserService {

    private final UserRepository userRepository;
    private final RefreshTokenService refreshTokenService;
    private final SessionGuard sessionGuard;
    private final AdminAuditService adminAuditService;

    /** 정지한 계정의 책은 목록에서 빠진다(BookRepository.VISIBLE) — 순위 캐시에 남아 있지 않게 비운다 */
    @Transactional
    @CacheEvict(value = {"books-rating", "books-views"}, allEntries = true)
    public void suspend(String adminEmail, Long userId) {
        User user = userRepository.findById(userId).orElseThrow(UserNotFoundException::new);
        if (user.getRole() == Role.ADMIN) {
            throw new IllegalStateException("관리자 계정은 정지할 수 없습니다.");
        }
        if (user.isSuspended()) return;
        user.suspend();
        refreshTokenService.deleteByEmail(user.getEmail());
        sessionGuard.accountDeleted(user.getEmail());
        adminAuditService.record(adminEmail, "SUSPEND_USER", "계정 #" + userId + " " + user.getNickname());
    }

    @Transactional
    @CacheEvict(value = {"books-rating", "books-views"}, allEntries = true)
    public void unsuspend(String adminEmail, Long userId) {
        User user = userRepository.findById(userId).orElseThrow(UserNotFoundException::new);
        if (!user.isSuspended()) return;
        user.unsuspend();
        sessionGuard.forget(user.getEmail());
        adminAuditService.record(adminEmail, "UNSUSPEND_USER", "계정 #" + userId + " " + user.getNickname());
    }
}
