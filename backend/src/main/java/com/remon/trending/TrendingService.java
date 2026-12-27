package com.remon.trending;

import com.remon.config.BusinessTime;
import com.remon.like.BookLikeRepository;
import com.remon.review.repository.ReviewRepository;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.TransactionDefinition;
import org.springframework.transaction.support.TransactionTemplate;

import java.time.LocalDate;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/**
 * 이번 주 인기 책 — 최근 7일의 조회수 + 좋아요×3 + 리뷰×3 으로 순위를 매긴다.
 * 조회수는 book_daily_views 에 하루 단위로 쌓고(조회수가 실제로 올라갈 때만), 30일 지난 줄은 지운다.
 * 순위(책 id 목록)는 trending.cache-seconds(기본 5분) 동안 서버 메모리에 둔다.
 */
@Slf4j
@Service
public class TrendingService {

    public static final int WINDOW_DAYS = 7;
    private static final int KEEP_DAYS = 30;
    private static final int LIKE_WEIGHT = 3;
    private static final int REVIEW_WEIGHT = 3;
    /** 숨긴 작가·비공개 책이 빠져도 화면을 채울 수 있게 넉넉히 뽑아 둔다 */
    private static final int MAX_RANKED = 40;

    private final BookDailyViewRepository dailyViewRepository;
    private final BookLikeRepository bookLikeRepository;
    private final ReviewRepository reviewRepository;
    private final BusinessTime businessTime;
    private final TransactionTemplate newTransaction;
    private final long cacheMillis;

    private volatile List<Long> cachedIds;
    private volatile long cachedAt;

    public TrendingService(BookDailyViewRepository dailyViewRepository, BookLikeRepository bookLikeRepository,
                           ReviewRepository reviewRepository, BusinessTime businessTime,
                           PlatformTransactionManager transactionManager,
                           @Value("${trending.cache-seconds:300}") long cacheSeconds) {
        this.dailyViewRepository = dailyViewRepository;
        this.bookLikeRepository  = bookLikeRepository;
        this.reviewRepository    = reviewRepository;
        this.businessTime        = businessTime;
        this.newTransaction      = new TransactionTemplate(transactionManager);
        this.newTransaction.setPropagationBehavior(TransactionDefinition.PROPAGATION_REQUIRES_NEW);
        this.cacheMillis         = cacheSeconds * 1000;
    }

    /**
     * 오늘 조회수 +1. 책 상세 조회 도중에 부르므로 따로 떼어 낸 트랜잭션에서 하고, 실패해도 예외를 던지지 않는다
     * (같은 책의 오늘 첫 조회가 동시에 두 번 들어오면 하나는 유일 키에 걸려 버려진다).
     */
    public void recordView(Long bookId) {
        try {
            LocalDate today = businessTime.today();
            newTransaction.executeWithoutResult(status -> {
                if (dailyViewRepository.increment(bookId, today) == 0) {
                    dailyViewRepository.save(new BookDailyView(bookId, today));
                }
            });
        } catch (Exception e) {
            log.debug("하루 조회수 기록 실패 - bookId: {}, {}", bookId, e.getMessage());
        }
    }

    /** 최근 7일 점수가 높은 책 id (높은 순). 목록에 보여도 되는 책인지는 부르는 쪽이 확인한다 */
    public List<Long> rankedBookIds() {
        List<Long> cached = cachedIds;
        if (cached != null && cacheMillis > 0 && System.currentTimeMillis() - cachedAt < cacheMillis) {
            return cached;
        }
        LocalDate since = businessTime.today().minusDays(WINDOW_DAYS - 1);
        Map<Long, Long> scores = new HashMap<>();
        add(scores, dailyViewRepository.sumViewsSince(since), 1);
        add(scores, bookLikeRepository.countLikesSince(since.atStartOfDay()), LIKE_WEIGHT);
        add(scores, reviewRepository.countReviewsSince(since.atStartOfDay()), REVIEW_WEIGHT);
        List<Long> ranked = scores.entrySet().stream()
                .sorted(Map.Entry.<Long, Long>comparingByValue().reversed()
                        .thenComparing(Map.Entry.<Long, Long>comparingByKey().reversed()))
                .limit(MAX_RANKED)
                .map(Map.Entry::getKey)
                .toList();
        cachedIds = ranked;
        cachedAt = System.currentTimeMillis();
        return ranked;
    }

    private static void add(Map<Long, Long> scores, List<Object[]> rows, int weight) {
        for (Object[] row : rows) {
            scores.merge((Long) row[0], ((Number) row[1]).longValue() * weight, Long::sum);
        }
    }

    /** 책이 지워질 때 */
    public void forgetBook(Long bookId) {
        dailyViewRepository.deleteByBookId(bookId);
    }

    @Scheduled(cron = "0 30 4 * * *", zone = "${app.business-zone:Asia/Seoul}")
    public void cleanUp() {
        try {
            int deleted = newTransaction.execute(status ->
                    dailyViewRepository.deleteOlderThan(businessTime.today().minusDays(KEEP_DAYS)));
            if (deleted > 0) log.info("오래된 하루 조회수 {}줄 삭제", deleted);
        } catch (Exception e) {
            log.warn("오래된 하루 조회수 삭제 실패: {}", e.getMessage());
        }
    }
}
