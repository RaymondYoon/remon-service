package com.remon.aiusage;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import com.remon.alert.OpsAlertService;
import org.springframework.web.client.HttpClientErrorException;

import java.nio.charset.StandardCharsets;

import static org.assertj.core.api.Assertions.assertThat;

/** AI 사용량 기록과 합계 — 실제 쿼리로 확인 (기록이 따로 떼어 낸 트랜잭션이라 테스트가 직접 지운다) */
@SpringBootTest
class AiUsageServiceTest {

    @Autowired private AiUsageService service;
    @Autowired private AiUsageDailyRepository repository;
    @MockitoBean private OpsAlertService alerts;

    @BeforeEach
    @AfterEach
    void clean() {
        repository.deleteAll();
    }

    @Test
    @DisplayName("호출을 하루 한 줄에 더해 쌓고, 실패는 마지막 오류와 함께 남긴다")
    void 기록과_합계() {
        service.recordSuccess(AiUsageService.GEMINI, 1000, 2500);
        service.recordSuccess(AiUsageService.GEMINI, 3000, 2000);
        service.recordFailure(AiUsageService.GEMINI, new HttpClientErrorException(HttpStatus.TOO_MANY_REQUESTS, "Too Many",
                new HttpHeaders(),
                "{\"error\":{\"code\":429,\"message\":\"You exceeded your current quota\",\"status\":\"RESOURCE_EXHAUSTED\"}}"
                        .getBytes(StandardCharsets.UTF_8), StandardCharsets.UTF_8));
        service.recordSuccess(AiUsageService.OPENAI, 0, 0);

        assertThat(repository.count()).isEqualTo(2);
        // 429 는 관리자에게 바로 알린다. 잔액 5달러에서 한 장 썼으니 크레딧 알림은 없다
        org.mockito.Mockito.verify(alerts).record(OpsAlertService.Kind.AI_QUOTA,
                "Gemini: 429 RESOURCE_EXHAUSTED: You exceeded your current quota");
        org.mockito.Mockito.verify(alerts, org.mockito.Mockito.never())
                .record(org.mockito.ArgumentMatchers.eq(OpsAlertService.Kind.LOW_CREDIT), org.mockito.ArgumentMatchers.anyString());
        AiUsageResponse summary = service.summary();

        assertThat(summary.gemini().today()).isEqualTo(new AiUsageResponse.Period(3, 1, 4000, 4500));
        assertThat(summary.gemini().week()).isEqualTo(summary.gemini().today());
        assertThat(summary.gemini().month()).isEqualTo(summary.gemini().today());
        assertThat(summary.gemini().lastError()).isEqualTo("429 RESOURCE_EXHAUSTED: You exceeded your current quota");
        assertThat(summary.gemini().lastErrorAt()).isNotBlank();
        assertThat(summary.openai().today()).isEqualTo(new AiUsageResponse.Period(1, 0, 0, 0));
        assertThat(summary.openai().lastError()).isNull();
        // 표지 한 장 0.011달러 — 이번 달 0.01달러, 잔액 5달러에서 뺀 4.99달러
        assertThat(summary.gemini().cost()).isNull();
        assertThat(summary.openai().cost())
                .isEqualTo(new AiUsageResponse.Cost(0.011, 0.01, 5.0, "2020-01-01", 4.99));
    }

    @Test
    @DisplayName("책 한 권을 만드는 스레드에서 부른 호출만 따로 센다")
    void 책별_호출_수() {
        AiCallTally tally = AiCallTally.begin();
        try {
            service.recordSuccess(AiUsageService.GEMINI, 100, 200);
            service.recordFailure(AiUsageService.GEMINI, new IllegalStateException("끊김"));
            service.recordSuccess(AiUsageService.OPENAI, 50, 60);
        } finally {
            AiCallTally.end();
        }
        service.recordSuccess(AiUsageService.GEMINI, 999, 999); // 끝난 뒤의 호출은 세지 않는다

        assertThat(tally.geminiCalls()).isEqualTo(2);
        assertThat(tally.geminiFailures()).isEqualTo(1);
        assertThat(tally.openAiCalls()).isEqualTo(1);
        assertThat(tally.inputTokens()).isEqualTo(100);
        assertThat(tally.outputTokens()).isEqualTo(200);
    }

    @Test
    @DisplayName("오류 설명은 한 줄로 줄이고 300자를 넘기지 않는다")
    void 오류_한_줄() {
        assertThat(AiUsageService.describe(new HttpClientErrorException(HttpStatus.TOO_MANY_REQUESTS, "Too Many",
                new HttpHeaders(), "{\"error\":{\"code\":\"insufficient_quota\",\"message\":\"You exceeded\\nyour quota.\"}}"
                        .getBytes(StandardCharsets.UTF_8), StandardCharsets.UTF_8)))
                .isEqualTo("429 insufficient_quota: You exceeded your quota.");
        assertThat(AiUsageService.describe(new IllegalStateException("가".repeat(500)))).hasSize(300);
    }
}
