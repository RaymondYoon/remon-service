package com.remon.lemon.service;

import com.remon.exception.BusinessException;
import com.remon.exception.ErrorCode;
import com.remon.lemon.dto.LemonResponse;
import com.remon.lemon.entity.UserLemon;
import com.remon.lemon.repository.UserLemonRepository;
import com.remon.user.entity.Role;
import com.remon.user.entity.User;
import com.remon.user.repository.UserRepository;
import com.remon.config.BusinessTime;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;

@Service
@Transactional
public class LemonService {

    static final int MAX_DAILY = 2;
    /** 리뷰를 쓰면 받는 보너스 레몬 — 하루 한 번, 그날만 쓸 수 있다(다음 날 충전 때 사라진다) */
    static final int REVIEW_BONUS = 1;

    private final UserLemonRepository userLemonRepository;
    private final UserRepository userRepository;

    private final BusinessTime businessTime;

    public LemonService(UserLemonRepository userLemonRepository, UserRepository userRepository,
                        BusinessTime businessTime) {
        this.userLemonRepository = userLemonRepository;
        this.userRepository = userRepository;
        this.businessTime = businessTime;
    }

    public LemonResponse getLemonInfo(String email) {
        User user = findUser(email);
        if (isUnlimited(user)) {
            return new LemonResponse(MAX_DAILY, MAX_DAILY, 0, true);
        }
        UserLemon lemon = userLemonRepository.findById(user.getId())
                .orElseGet(() -> createFull(user.getId()));
        chargeIfNewDay(lemon);
        int used = todaysLimit(lemon) - lemon.getLemonCount();
        return new LemonResponse(lemon.getLemonCount(), MAX_DAILY, Math.max(0, used), false, !hasBonusToday(lemon));
    }

    public void consumeLemon(String email) {
        User user = findUser(email);
        if (isUnlimited(user)) {
            return;
        }
        Long userId = user.getId();

        // 비관적 락으로 조회 (동시 차감 방지)
        UserLemon lemon = userLemonRepository.findByUserIdWithLock(userId)
                .orElseGet(() -> createFull(userId));
        chargeIfNewDay(lemon);

        // 차감 전 잔량 재확인
        if (lemon.getLemonCount() < 1) {
            throw new BusinessException(ErrorCode.LEMON_INSUFFICIENT);
        }
        lemon.setLemonCount(lemon.getLemonCount() - 1);
    }

    /**
     * 생성 실패로 소모한 레몬 1개를 돌려준다.
     * 중복 환불 방지는 호출부(BookGenerationFailureService)의 lemon_refunded 플래그가 담당한다.
     *  - 오늘 충전분이 아니면(날짜가 지남) 다음 조회 시 어차피 최대치로 충전되므로 변경하지 않는다.
     *  - 하루 최대치(MAX_DAILY)를 넘기지 않는다.
     */
    public void refundLemon(Long userId) {
        userLemonRepository.findByUserIdWithLock(userId).ifPresent(lemon -> {
            if (isChargedBeforeToday(lemon)) {
                return;
            }
            lemon.setLemonCount(Math.min(todaysLimit(lemon), lemon.getLemonCount() + 1));
        });
    }

    /**
     * 리뷰 보너스: 레몬 1개를 더 준다 — 하루 한 번(서비스 시간대 기준), 관리자는 제외.
     *
     * @return 이번에 레몬을 줬으면 true
     */
    public boolean grantReviewBonus(Long userId) {
        User user = userRepository.findById(userId).orElse(null);
        if (user == null || isUnlimited(user)) return false;
        UserLemon lemon = userLemonRepository.findByUserIdWithLock(userId)
                .orElseGet(() -> createFull(userId));
        chargeIfNewDay(lemon);
        if (hasBonusToday(lemon)) return false;
        lemon.setLemonCount(lemon.getLemonCount() + REVIEW_BONUS);
        lemon.setLastBonusDate(today());
        return true;
    }

    private boolean hasBonusToday(UserLemon lemon) {
        return today().equals(lemon.getLastBonusDate());
    }

    /** 오늘 가질 수 있는 최대 레몬 — 보너스를 받은 날은 하나 더 */
    private int todaysLimit(UserLemon lemon) {
        return MAX_DAILY + (hasBonusToday(lemon) ? REVIEW_BONUS : 0);
    }

    /** 관리자는 레몬 제한 없이 책을 만들 수 있다 (운영 점검·프롬프트 확인용) */
    private static boolean isUnlimited(User user) {
        return user.getRole() == Role.ADMIN;
    }

    private UserLemon createFull(Long userId) {
        return userLemonRepository.save(new UserLemon(userId, MAX_DAILY, today()));
    }

    /** 마지막 충전일이 오늘(서비스 시간대 기준) 이전이면 최대치로 충전한다. */
    private void chargeIfNewDay(UserLemon lemon) {
        if (isChargedBeforeToday(lemon)) {
            lemon.setLemonCount(MAX_DAILY);
            lemon.setLastChargeDate(today());
        }
    }

    private boolean isChargedBeforeToday(UserLemon lemon) {
        return lemon.getLastChargeDate() == null || lemon.getLastChargeDate().isBefore(today());
    }

    private LocalDate today() {
        return businessTime.today();
    }

    private User findUser(String email) {
        return userRepository.getByEmail(email);
    }
}
