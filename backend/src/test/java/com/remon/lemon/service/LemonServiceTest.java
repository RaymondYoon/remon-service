package com.remon.lemon.service;

import com.remon.exception.BusinessException;
import com.remon.exception.ErrorCode;
import com.remon.lemon.dto.LemonResponse;
import com.remon.lemon.entity.UserLemon;
import com.remon.lemon.repository.UserLemonRepository;
import com.remon.user.entity.Role;
import com.remon.user.entity.User;
import com.remon.user.repository.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.time.LocalDate;
import java.util.Optional;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicInteger;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class LemonServiceTest {

    @Mock
    private UserLemonRepository userLemonRepository;

    @Mock
    private UserRepository userRepository;

    private LemonService lemonService;
    private User testUser;

    @BeforeEach
    void setUp() {
        lemonService = new LemonService(userLemonRepository, userRepository,
                new com.remon.config.BusinessTime(java.time.Clock.systemDefaultZone(), java.time.ZoneId.systemDefault().getId()));
        testUser = User.builder()
                .id(1L)
                .email("user@test.com")
                .password("pw")
                .provider("local")
                .nickname("tester")
                .role(Role.USER)
                .build();
    }

    @Test
    @DisplayName("consumeLemon - 레몬 1개, 동시 2회 요청 시 레몬 음수 방지")
    void consumeLemon_동시_요청_시_음수_방지() throws InterruptedException {
        // 실제 DB 환경에서는 비관적 락(PESSIMISTIC_WRITE)이 직렬화를 보장.
        // 단위 테스트에서는 공유 UserLemon 객체를 통해 guard 로직(lemonCount < 1 체크)이
        // 레몬 음수 방지를 보장하는지 CountDownLatch로 동시성을 시뮬레이션.
        UserLemon sharedLemon = new UserLemon(1L, 1, LocalDate.now());

        when(userRepository.getByEmail("user@test.com")).thenReturn(testUser);
        when(userLemonRepository.findByUserIdWithLock(1L)).thenReturn(Optional.of(sharedLemon));

        AtomicInteger successCount = new AtomicInteger(0);
        AtomicInteger failCount = new AtomicInteger(0);
        CountDownLatch startLatch = new CountDownLatch(1);
        CountDownLatch doneLatch = new CountDownLatch(2);

        for (int i = 0; i < 2; i++) {
            new Thread(() -> {
                try {
                    startLatch.await();
                    lemonService.consumeLemon("user@test.com");
                    successCount.incrementAndGet();
                } catch (BusinessException e) {
                    failCount.incrementAndGet();
                } catch (InterruptedException e) {
                    Thread.currentThread().interrupt();
                } finally {
                    doneLatch.countDown();
                }
            }).start();
        }

        startLatch.countDown(); // 두 스레드 동시 시작
        doneLatch.await(5, TimeUnit.SECONDS);

        // 핵심 검증: 레몬 개수는 절대 음수가 되어서는 안 됨
        assertThat(sharedLemon.getLemonCount()).isGreaterThanOrEqualTo(0);
        assertThat(successCount.get() + failCount.get()).isEqualTo(2);
    }

    @Test
    @DisplayName("consumeLemon - 레몬 0개일 때 LEMON_INSUFFICIENT 예외 발생")
    void consumeLemon_레몬_부족_시_예외_발생() {
        UserLemon emptyLemon = new UserLemon(1L, 0, LocalDate.now());

        when(userRepository.getByEmail("user@test.com")).thenReturn(testUser);
        when(userLemonRepository.findByUserIdWithLock(1L)).thenReturn(Optional.of(emptyLemon));

        assertThatThrownBy(() -> lemonService.consumeLemon("user@test.com"))
                .isInstanceOf(BusinessException.class)
                .hasMessageContaining("레몬")
                .extracting(e -> ((BusinessException) e).getErrorCode())
                .isEqualTo(ErrorCode.LEMON_INSUFFICIENT);
    }

    @Test
    @DisplayName("getLemonInfo - 오늘 이미 충전된 경우 MAX_DAILY로 초기화되지 않음 (하루 한 번만 충전)")
    void chargeLemons_하루_한번만_충전() {
        // Given: 오늘 이미 충전됨 (lastChargeDate = 오늘), lemonCount = 2
        UserLemon alreadyCharged = new UserLemon(1L, 2, LocalDate.now());

        when(userRepository.getByEmail("user@test.com")).thenReturn(testUser);
        when(userLemonRepository.findById(1L)).thenReturn(Optional.of(alreadyCharged));

        // When
        LemonResponse response = lemonService.getLemonInfo("user@test.com");

        // Then: 오늘 이미 충전됐으므로 lemonCount=2 그대로 유지 (MAX_DAILY=3으로 초기화 안 됨)
        assertThat(alreadyCharged.getLemonCount()).isEqualTo(2);
        assertThat(response.getLemonCount()).isEqualTo(2);
    }

    @Test
    @DisplayName("refundLemon - 오늘 소모한 레몬 1개를 돌려준다")
    void refundLemon_오늘_소모분_환불() {
        UserLemon lemon = new UserLemon(1L, 0, LocalDate.now());
        when(userLemonRepository.findByUserIdWithLock(1L)).thenReturn(Optional.of(lemon));

        lemonService.refundLemon(1L);

        assertThat(lemon.getLemonCount()).isEqualTo(1);
    }

    @Test
    @DisplayName("refundLemon - 하루 최대치(MAX_DAILY)를 넘기지 않는다")
    void refundLemon_최대치_초과_방지() {
        UserLemon lemon = new UserLemon(1L, LemonService.MAX_DAILY, LocalDate.now());
        when(userLemonRepository.findByUserIdWithLock(1L)).thenReturn(Optional.of(lemon));

        lemonService.refundLemon(1L);

        assertThat(lemon.getLemonCount()).isEqualTo(LemonService.MAX_DAILY);
    }

    @Test
    @DisplayName("refundLemon - 어제 충전분이면 변경하지 않는다 (다음 조회 시 어차피 최대치로 충전)")
    void refundLemon_지난날_충전분은_변경없음() {
        UserLemon lemon = new UserLemon(1L, 0, LocalDate.now().minusDays(1));
        when(userLemonRepository.findByUserIdWithLock(1L)).thenReturn(Optional.of(lemon));

        lemonService.refundLemon(1L);

        assertThat(lemon.getLemonCount()).isZero();
    }

    @Test
    @DisplayName("getLemonInfo - 서버가 UTC 여도 한국 시간 자정이 지나면 충전된다")
    void 충전_기준은_서비스_시간대() {
        // UTC 1월 1일 15:30 = KST 1월 2일 00:30 → 서비스 기준으로는 이미 다음 날
        java.time.Clock utcClock = java.time.Clock.fixed(
                java.time.Instant.parse("2026-01-01T15:30:00Z"), java.time.ZoneOffset.UTC);
        LemonService kstService = new LemonService(userLemonRepository, userRepository,
                new com.remon.config.BusinessTime(utcClock, "Asia/Seoul"));
        UserLemon lemon = new UserLemon(1L, 0, LocalDate.of(2026, 1, 1));
        when(userRepository.getByEmail("user@test.com")).thenReturn(testUser);
        when(userLemonRepository.findById(1L)).thenReturn(Optional.of(lemon));

        LemonResponse response = kstService.getLemonInfo("user@test.com");

        assertThat(response.getLemonCount()).isEqualTo(LemonService.MAX_DAILY);
        assertThat(lemon.getLastChargeDate()).isEqualTo(LocalDate.of(2026, 1, 2));
    }

    @Test
    @DisplayName("grantReviewBonus - 하루 한 번만 레몬 1개를 더 주고, 받은 날은 한도가 하나 늘어난다")
    void 리뷰_보너스는_하루_한_번() {
        UserLemon lemon = new UserLemon(1L, 0, LocalDate.now());
        when(userRepository.findById(1L)).thenReturn(Optional.of(testUser));
        when(userRepository.getByEmail("user@test.com")).thenReturn(testUser);
        when(userLemonRepository.findByUserIdWithLock(1L)).thenReturn(Optional.of(lemon));
        when(userLemonRepository.findById(1L)).thenReturn(Optional.of(lemon));

        assertThat(lemonService.getLemonInfo("user@test.com").isBonusAvailable()).isTrue();
        assertThat(lemonService.grantReviewBonus(1L)).isTrue();
        assertThat(lemonService.grantReviewBonus(1L)).isFalse();

        assertThat(lemon.getLemonCount()).isEqualTo(1);
        LemonResponse info = lemonService.getLemonInfo("user@test.com");
        assertThat(info.isBonusAvailable()).isFalse();
        // 오늘 한도 3(기본 2 + 보너스 1) 중 2개를 썼다
        assertThat(info.getUsedToday()).isEqualTo(2);
    }

    @Test
    @DisplayName("grantReviewBonus - 가득 찬 상태에서 받으면 3개가 되고, 다음 날에는 다시 2개로 돌아간다")
    void 리뷰_보너스는_그날만() {
        java.time.Clock firstDay = java.time.Clock.fixed(java.time.Instant.parse("2026-01-01T03:00:00Z"), java.time.ZoneOffset.UTC);
        java.time.Clock nextDay = java.time.Clock.fixed(java.time.Instant.parse("2026-01-02T03:00:00Z"), java.time.ZoneOffset.UTC);
        UserLemon lemon = new UserLemon(1L, 2, LocalDate.of(2026, 1, 1));
        when(userRepository.findById(1L)).thenReturn(Optional.of(testUser));
        when(userRepository.getByEmail("user@test.com")).thenReturn(testUser);
        when(userLemonRepository.findByUserIdWithLock(1L)).thenReturn(Optional.of(lemon));
        when(userLemonRepository.findById(1L)).thenReturn(Optional.of(lemon));

        LemonService today = new LemonService(userLemonRepository, userRepository,
                new com.remon.config.BusinessTime(firstDay, "Asia/Seoul"));
        assertThat(today.grantReviewBonus(1L)).isTrue();
        assertThat(lemon.getLemonCount()).isEqualTo(3);
        // 보너스로 받은 레몬을 써서 만든 책이 실패하면 3개까지 돌려받는다
        today.consumeLemon("user@test.com");
        today.refundLemon(1L);
        assertThat(lemon.getLemonCount()).isEqualTo(3);

        LemonService tomorrow = new LemonService(userLemonRepository, userRepository,
                new com.remon.config.BusinessTime(nextDay, "Asia/Seoul"));
        LemonResponse info = tomorrow.getLemonInfo("user@test.com");
        assertThat(info.getLemonCount()).isEqualTo(LemonService.MAX_DAILY);
        assertThat(info.isBonusAvailable()).isTrue();
    }

    @Test
    @DisplayName("grantReviewBonus - 관리자(무제한)와 없는 계정에는 주지 않는다")
    void 리뷰_보너스_대상_아님() {
        User admin = User.builder().id(9L).email("admin@test.com").password("pw").provider("local")
                .nickname("admin").role(Role.ADMIN).build();
        when(userRepository.findById(9L)).thenReturn(Optional.of(admin));
        when(userRepository.findById(404L)).thenReturn(Optional.empty());

        assertThat(lemonService.grantReviewBonus(9L)).isFalse();
        assertThat(lemonService.grantReviewBonus(404L)).isFalse();
    }

    @Test
    @DisplayName("관리자는 레몬이 차감되지 않고, 조회 시 항상 가득 찬 무제한 상태로 보인다")
    void 관리자는_레몬_무제한() {
        User admin = User.builder()
                .id(9L).email("admin@test.com").password("pw").provider("local")
                .nickname("admin").role(Role.ADMIN).build();
        when(userRepository.getByEmail("admin@test.com")).thenReturn(admin);

        for (int i = 0; i < 5; i++) {
            lemonService.consumeLemon("admin@test.com");
        }
        LemonResponse response = lemonService.getLemonInfo("admin@test.com");

        assertThat(response.isUnlimited()).isTrue();
        assertThat(response.getLemonCount()).isEqualTo(LemonService.MAX_DAILY);
        assertThat(response.getUsedToday()).isZero();
        org.mockito.Mockito.verifyNoInteractions(userLemonRepository);
    }
}
