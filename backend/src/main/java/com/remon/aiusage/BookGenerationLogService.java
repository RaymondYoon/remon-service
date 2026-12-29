package com.remon.aiusage;

import com.remon.book.service.BookDeletedEvent;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.List;

/**
 * 책별 생성 기록 — 책 한 권에 AI 를 몇 번 불렀는지, 얼마나 걸렸는지, 본문 자동 점검 결과.
 * 기록에 실패해도 예외를 던지지 않는다 (기록 때문에 책 생성이 실패하면 안 된다).
 */
@Slf4j
@Service
public class BookGenerationLogService {

    public static final String DONE = "DONE";
    public static final String FAILED = "FAILED";

    private static final DateTimeFormatter TIME_FORMAT = DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm");

    private final BookGenerationLogRepository repository;
    private final Clock businessClock;

    public BookGenerationLogService(BookGenerationLogRepository repository, Clock clock,
                                    @Value("${app.business-zone:Asia/Seoul}") String businessZone) {
        this.repository = repository;
        this.businessClock = clock.withZone(ZoneId.of(businessZone));
    }

    public void save(Long bookId, String title, String result, AiCallTally tally, long textMs, long coverMs,
                     int contentLength, boolean coverSaved, List<String> issues) {
        try {
            String joined = issues == null || issues.isEmpty() ? null
                    : String.join(BookGenerationLog.ISSUE_SEPARATOR, issues);
            if (joined != null && joined.length() > BookGenerationLog.ISSUES_MAX_LENGTH) {
                joined = joined.substring(0, BookGenerationLog.ISSUES_MAX_LENGTH);
            }
            repository.save(new BookGenerationLog(bookId, title, result, tally, textMs, coverMs, contentLength,
                    coverSaved, joined, LocalDateTime.now(businessClock)));
        } catch (Exception e) {
            log.warn("생성 기록 저장 실패 - bookId: {}, {}", bookId, e.getMessage());
        }
    }

    /** 최근에 만든 책 30권 (새 것부터) */
    @Transactional(readOnly = true)
    public List<BookGenerationLogResponse> recent() {
        return repository.findTop30ByOrderByIdDesc().stream()
                .map(g -> BookGenerationLogResponse.from(g, g.getCreatedAt().format(TIME_FORMAT)))
                .toList();
    }

    /** 책이 지워지면 그 책의 기록도 함께 지운다 — 삭제와 같은 트랜잭션에서 실행된다 (BookService.deleteWithRelations 가 이벤트를 낸다) */
    @EventListener
    @Transactional
    public void onBookDeleted(BookDeletedEvent event) {
        repository.deleteByBookId(event.bookId());
    }
}
