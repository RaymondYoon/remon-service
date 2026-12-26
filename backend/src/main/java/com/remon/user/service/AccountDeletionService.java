package com.remon.user.service;

import com.remon.block.UserBlockRepository;
import com.remon.book.repository.BookRepository;
import com.remon.book.service.BookService;
import com.remon.follow.repository.FollowRepository;
import com.remon.lemon.repository.UserLemonRepository;
import com.remon.library.repository.UserBookRepository;
import com.remon.like.BookLikeRepository;
import com.remon.logging.MaskingUtil;
import com.remon.notification.repository.NotificationRepository;
import com.remon.report.ReportRepository;
import com.remon.review.repository.ReviewRepository;
import com.remon.user.entity.User;
import com.remon.user.repository.EmailVerificationRepository;
import com.remon.user.repository.OAuthCodeRepository;
import com.remon.user.repository.RefreshTokenRepository;
import com.remon.user.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * 회원 탈퇴 — 계정과 그 계정이 남긴 것을 한 트랜잭션에서 모두 지운다
 * (다른 사람이 다음 편을 쓴 공개 책만 "탈퇴한 사용자" 이름으로 남긴다 — BookService.deleteAllBooksOf).
 * (리뷰·팔로우는 user 를 외래 키로 가리켜서, 먼저 지우지 않으면 계정 삭제가 DB 에서 거부된다.
 *  중간에 실패하면 로그인 토큰을 포함해 아무것도 지워지지 않는다)
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class AccountDeletionService {

    private final UserRepository userRepository;
    private final BookService bookService;
    private final BookRepository bookRepository;
    private final ReviewRepository reviewRepository;
    private final FollowRepository followRepository;
    private final NotificationRepository notificationRepository;
    private final BookLikeRepository bookLikeRepository;
    private final ReportRepository reportRepository;
    private final UserBlockRepository userBlockRepository;
    private final UserBookRepository userBookRepository;
    private final UserLemonRepository userLemonRepository;
    private final EmailVerificationRepository emailVerificationRepository;
    private final OAuthCodeRepository oAuthCodeRepository;
    private final RefreshTokenRepository refreshTokenRepository;
    private final jakarta.persistence.EntityManager entityManager;
    private final com.remon.security.SessionGuard sessionGuard;

    @Transactional
    public void delete(String email) {
        log.info("회원 탈퇴 요청: {}", MaskingUtil.maskEmail(email));
        User user = userRepository.getByEmail(email);
        Long userId = user.getId();

        // 내가 만든 책 (책에 달린 리뷰·서재·좋아요·알림, 표지 그림 포함)
        // — 다른 사람이 이어 쓴 책만 "탈퇴한 사용자" 이름으로 남는다
        bookService.deleteAllBooksOf(userId);

        // 내가 남의 책·사람에게 남긴 것
        reviewRepository.deleteByUserId(userId);
        followRepository.deleteByUserId(userId);
        notificationRepository.deleteByUserId(userId);
        bookRepository.decrementLikeCountsOf(userId); // 좋아요 수를 먼저 줄이고 기록을 지운다
        bookLikeRepository.deleteByUserId(userId);
        reportRepository.deleteByReporterId(userId);
        userBlockRepository.deleteByUserId(userId);
        userBookRepository.deleteByUserId(userId);

        // 계정에 딸린 것
        userLemonRepository.deleteById(userId);
        emailVerificationRepository.deleteByEmail(email);
        oAuthCodeRepository.deleteByEmail(email);
        refreshTokenRepository.deleteByEmail(email);

        // 위에서 지운 리뷰·팔로우가 메모리에 남아 있으면 계정 삭제 때 걸리므로, 반영하고 비운 뒤 계정을 지운다
        entityManager.flush();
        entityManager.clear();
        userRepository.deleteById(userId);
        // 아직 만료되지 않은 액세스 토큰도 바로 거절한다
        sessionGuard.accountDeleted(email);
        log.info("회원 탈퇴 완료: {}", MaskingUtil.maskEmail(email));
    }
}
