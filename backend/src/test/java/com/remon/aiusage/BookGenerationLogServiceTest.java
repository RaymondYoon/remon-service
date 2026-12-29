package com.remon.aiusage;

import com.remon.book.service.BookDeletedEvent;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.ApplicationEventPublisher;

import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

/** 책별 생성 기록 — 실제 표에 저장하고 읽어 본다 */
@SpringBootTest
class BookGenerationLogServiceTest {

    @Autowired private BookGenerationLogService service;
    @Autowired private BookGenerationLogRepository repository;
    @Autowired private AiUsageService usage;
    @Autowired private AiUsageDailyRepository usageRepository;
    @Autowired private ApplicationEventPublisher events;

    @BeforeEach
    @AfterEach
    void clean() {
        repository.deleteAll();
        usageRepository.deleteAll();
    }

    @Test
    @DisplayName("호출 수·걸린 시간·점검 결과를 남기고, 새 것부터 보여 주며, 책이 지워지면 함께 지운다")
    void 저장_조회_삭제() {
        AiCallTally tally = AiCallTally.begin();
        try {
            usage.recordSuccess(AiUsageService.GEMINI, 1200, 3400);
            usage.recordSuccess(AiUsageService.GEMINI, 800, 600);
            usage.recordSuccess(AiUsageService.OPENAI, 0, 0);
        } finally {
            AiCallTally.end();
        }
        service.save(1L, "첫 책", BookGenerationLogService.DONE, tally, 41_600, 28_400, 5800, true, List.of());
        service.save(2L, "둘째 책", BookGenerationLogService.DONE, tally, 1000, 0, 3000, false,
                List.of("주인공 이름이 본문에 없음: 모루", "분량 부족: 3000자"));

        List<BookGenerationLogResponse> recent = service.recent();

        assertThat(recent).extracting(BookGenerationLogResponse::bookId).containsExactly(2L, 1L);
        assertThat(recent.get(0).issues()).containsExactly("주인공 이름이 본문에 없음: 모루", "분량 부족: 3000자");
        BookGenerationLogResponse first = recent.get(1);
        assertThat(first.title()).isEqualTo("첫 책");
        assertThat(first.geminiCalls()).isEqualTo(2);
        assertThat(first.openAiCalls()).isEqualTo(1);
        assertThat(first.inputTokens()).isEqualTo(2000);
        assertThat(first.outputTokens()).isEqualTo(4000);
        assertThat(first.textSeconds()).isEqualTo(42);
        assertThat(first.coverSeconds()).isEqualTo(28);
        assertThat(first.coverSaved()).isTrue();
        assertThat(first.issues()).isEmpty();
        assertThat(first.createdAt()).isNotBlank();

        events.publishEvent(new BookDeletedEvent(2L, null));

        assertThat(service.recent()).extracting(BookGenerationLogResponse::bookId).containsExactly(1L);
    }
}
