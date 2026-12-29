package com.remon.aiusage;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.remon.alert.OpsAlertService;
import com.remon.config.BusinessTime;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.TransactionDefinition;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.web.client.HttpStatusCodeException;

import java.time.Clock;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.List;

/**
 * 외부 AI 호출 기록 — Gemini(본문·표지 설명)와 OpenAI(표지 그림)를 부를 때마다 하루 단위로 쌓는다.
 * 기록은 따로 떼어 낸 트랜잭션에서 하고 실패해도 예외를 던지지 않는다 (기록 때문에 책 생성이 실패하면 안 된다).
 */
@Slf4j
@Service
public class AiUsageService {

    public static final String GEMINI = "GEMINI";
    public static final String OPENAI = "OPENAI";

    private static final int ERROR_MAX_LENGTH = 300;
    private static final DateTimeFormatter TIME_FORMAT = DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm");
    private static final ObjectMapper JSON = new ObjectMapper();

    private final AiUsageDailyRepository repository;
    private final BusinessTime businessTime;
    private final Clock businessClock;
    private final TransactionTemplate newTransaction;
    private final long geminiDailyLimit;
    private final double openAiCostPerImage;
    private final double openAiCredit;
    private final LocalDate openAiCreditAsOf;
    private final double openAiCreditAlert;
    private final OpsAlertService alerts;

    /** 하루 한도의 이만큼을 쓰면 알린다 */
    private static final double GEMINI_LIMIT_ALERT_RATIO = 0.9;

    public AiUsageService(AiUsageDailyRepository repository, BusinessTime businessTime, Clock clock,
                          PlatformTransactionManager transactionManager,
                          @Value("${app.business-zone:Asia/Seoul}") String businessZone,
                          @Value("${ai.usage.gemini-daily-limit:0}") long geminiDailyLimit,
                          @Value("${ai.usage.openai-cost-per-image-usd:0.011}") double openAiCostPerImage,
                          @Value("${ai.usage.openai-credit-usd:0}") double openAiCredit,
                          @Value("${ai.usage.openai-credit-as-of:}") String openAiCreditAsOf,
                          @Value("${ai.usage.openai-credit-alert-usd:0.5}") double openAiCreditAlert,
                          OpsAlertService alerts) {
        this.repository = repository;
        this.businessTime = businessTime;
        this.businessClock = clock.withZone(ZoneId.of(businessZone));
        this.newTransaction = new TransactionTemplate(transactionManager);
        this.newTransaction.setPropagationBehavior(TransactionDefinition.PROPAGATION_REQUIRES_NEW);
        this.geminiDailyLimit = Math.max(0, geminiDailyLimit);
        this.openAiCostPerImage = Math.max(0, openAiCostPerImage);
        this.openAiCredit = Math.max(0, openAiCredit);
        this.openAiCreditAsOf = parseDate(openAiCreditAsOf);
        this.openAiCreditAlert = Math.max(0, openAiCreditAlert);
        this.alerts = alerts;
    }

    /** 호출 한 번 성공 — 토큰 수를 모르면 0 */
    public void recordSuccess(String provider, long inputTokens, long outputTokens) {
        AiCallTally.add(provider, false, inputTokens, outputTokens);
        write(provider, day -> repository.addSuccess(day, provider, Math.max(0, inputTokens), Math.max(0, outputTokens)));
        warnIfRunningLow(provider);
    }

    /** 호출 한 번 실패 — 오류는 한 줄로 줄여 마지막 것만 남긴다 */
    public void recordFailure(String provider, Throwable error) {
        AiCallTally.add(provider, true, 0, 0);
        String message = describe(error);
        if (isQuotaError(error, message)) {
            alerts.record(OpsAlertService.Kind.AI_QUOTA, label(provider) + ": " + message);
        }
        LocalDateTime now = LocalDateTime.now(businessClock);
        write(provider, day -> repository.addFailure(day, provider, message, now));
    }

    /** 429(요청 한도·크레딧 소진)이거나 응답에 한도·결제 문제라고 적혀 있는 오류 */
    static boolean isQuotaError(Throwable error, String message) {
        if (error instanceof HttpStatusCodeException http && http.getStatusCode().value() == 429) return true;
        String text = message == null ? "" : message.toLowerCase();
        return text.contains("insufficient_quota") || text.contains("resource_exhausted") || text.contains("billing");
    }

    private static String label(String provider) {
        return GEMINI.equals(provider) ? "Gemini" : "OpenAI";
    }

    /**
     * 호출이 성공한 뒤 남은 양을 보고, 얼마 남지 않았으면 관리자에게 알린다 (같은 알림을 얼마나 자주 보낼지는 OpsAlertService 가 정한다).
     * OpenAI: 남은 크레딧 추정이 ai.usage.openai-credit-alert-usd 아래 / Gemini: 오늘 호출이 하루 한도의 90% 이상.
     */
    private void warnIfRunningLow(String provider) {
        try {
            if (OPENAI.equals(provider) && openAiCreditAlert > 0 && openAiCredit > 0 && openAiCreditAsOf != null) {
                double remaining = remainingCredit();
                if (remaining < openAiCreditAlert) {
                    long covers = openAiCostPerImage > 0 ? (long) Math.floor(remaining / openAiCostPerImage) : 0;
                    alerts.record(OpsAlertService.Kind.LOW_CREDIT, "남은 크레딧 약 $" + String.format("%.2f", remaining)
                            + " (표지 약 " + covers + "장) — 충전한 뒤 OPENAI_CREDIT_USD · OPENAI_CREDIT_AS_OF 를 새로 넣어 주세요.");
                }
            } else if (GEMINI.equals(provider) && geminiDailyLimit > 0) {
                long calls = repository.findByUsageDateAndProvider(businessTime.today(), GEMINI)
                        .map(AiUsageDaily::getCalls).orElse(0L);
                if (calls >= geminiDailyLimit * GEMINI_LIMIT_ALERT_RATIO) {
                    alerts.record(OpsAlertService.Kind.GEMINI_LIMIT_NEAR,
                            "오늘 " + calls + "번 호출 / 하루 한도 " + geminiDailyLimit + "번");
                }
            }
        } catch (Exception e) {
            log.debug("AI 남은 양 확인 실패 - provider: {}, {}", provider, e.getMessage());
        }
    }

    private double remainingCredit() {
        double spent = repository.countSucceededSince(OPENAI, openAiCreditAsOf) * openAiCostPerImage;
        return cents(Math.max(0, openAiCredit - spent));
    }

    private interface Update {
        int apply(LocalDate day);
    }

    private void write(String provider, Update update) {
        try {
            LocalDate today = businessTime.today();
            if (newTransaction.execute(status -> update.apply(today)) > 0) return;
            try {
                newTransaction.executeWithoutResult(status -> repository.saveAndFlush(new AiUsageDaily(today, provider)));
            } catch (Exception duplicate) {
                // 오늘 첫 호출이 동시에 들어와 다른 쪽이 먼저 줄을 만든 경우 — 아래에서 그 줄에 더한다
            }
            newTransaction.execute(status -> update.apply(today));
        } catch (Exception e) {
            log.debug("AI 사용량 기록 실패 - provider: {}, {}", provider, e.getMessage());
        }
    }

    /**
     * 오류 한 줄 — "429 RESOURCE_EXHAUSTED: You exceeded your current quota…" 처럼 상태 코드와 응답의 설명만 남긴다.
     * (API 키는 요청 헤더로만 보내므로 응답·예외 메시지에는 들어 있지 않다)
     */
    static String describe(Throwable error) {
        String text;
        if (error instanceof HttpStatusCodeException http) {
            text = http.getStatusCode().value() + " " + errorDetail(http.getResponseBodyAsString());
        } else {
            text = error.getClass().getSimpleName() + (error.getMessage() != null ? ": " + error.getMessage() : "");
        }
        text = text.replaceAll("\\s+", " ").strip();
        return text.length() > ERROR_MAX_LENGTH ? text.substring(0, ERROR_MAX_LENGTH) : text;
    }

    /** Gemini `{error:{status,message}}` · OpenAI `{error:{code,message}}` 에서 설명만 꺼낸다 (JSON 이 아니면 앞부분 그대로) */
    private static String errorDetail(String body) {
        if (body == null || body.isBlank()) return "";
        try {
            JsonNode root = JSON.readTree(body);
            JsonNode err = root.isArray() ? root.path(0).path("error") : root.path("error");
            String kind = err.path("status").asText(err.path("code").asText(""));
            String message = err.path("message").asText("");
            if (!kind.isEmpty() || !message.isEmpty()) {
                return kind.isEmpty() ? message : kind + ": " + message;
            }
        } catch (Exception ignored) {
            // JSON 이 아닌 응답
        }
        return body;
    }

    /** "2026-12-28" 형식이 아니면 없는 것으로 본다 (설정 실수로 서버가 뜨지 못하면 안 된다) */
    private static LocalDate parseDate(String value) {
        if (value == null || value.isBlank()) return null;
        try {
            return LocalDate.parse(value.strip());
        } catch (Exception e) {
            log.warn("ai.usage.openai-credit-as-of 값을 날짜로 읽지 못했습니다 (예: 2026-12-28)");
            return null;
        }
    }

    /** 표지 한 장 값으로 어림한 OpenAI 지출 — 잔액과 그 잔액을 확인한 날이 설정돼 있으면 남은 크레딧도 */
    private AiUsageResponse.Cost openAiCost(AiUsageResponse.Period month) {
        double monthUsd = cents((month.calls() - month.failures()) * openAiCostPerImage);
        if (openAiCredit <= 0 || openAiCreditAsOf == null) {
            return new AiUsageResponse.Cost(openAiCostPerImage, monthUsd, null, null, null);
        }
        return new AiUsageResponse.Cost(openAiCostPerImage, monthUsd, openAiCredit, openAiCreditAsOf.toString(),
                remainingCredit());
    }

    private static double cents(double usd) {
        return Math.round(usd * 100) / 100.0;
    }

    /** 오늘 / 최근 7일 / 이번 달 합계와 가장 최근 오류 */
    public AiUsageResponse summary() {
        LocalDate today = businessTime.today();
        LocalDate weekStart = today.minusDays(6);
        LocalDate monthStart = today.withDayOfMonth(1);
        LocalDate since = weekStart.isBefore(monthStart) ? weekStart : monthStart;
        List<AiUsageDaily> rows = repository.findByUsageDateGreaterThanEqual(since);
        return new AiUsageResponse(
                provider(GEMINI, rows, today, weekStart, monthStart, geminiDailyLimit),
                provider(OPENAI, rows, today, weekStart, monthStart, 0));
    }

    private AiUsageResponse.Provider provider(String name, List<AiUsageDaily> rows, LocalDate today,
                                              LocalDate weekStart, LocalDate monthStart, long dailyLimit) {
        AiUsageResponse.Period day = AiUsageResponse.Period.EMPTY;
        AiUsageResponse.Period week = AiUsageResponse.Period.EMPTY;
        AiUsageResponse.Period month = AiUsageResponse.Period.EMPTY;
        for (AiUsageDaily row : rows) {
            if (!name.equals(row.getProvider())) continue;
            if (row.getUsageDate().equals(today)) day = day.plus(row);
            if (!row.getUsageDate().isBefore(weekStart)) week = week.plus(row);
            if (!row.getUsageDate().isBefore(monthStart)) month = month.plus(row);
        }
        AiUsageDaily lastFailed = repository
                .findFirstByProviderAndLastErrorAtIsNotNullOrderByLastErrorAtDesc(name).orElse(null);
        return new AiUsageResponse.Provider(day, week, month, dailyLimit,
                lastFailed == null ? null : lastFailed.getLastError(),
                lastFailed == null ? null : lastFailed.getLastErrorAt().format(TIME_FORMAT),
                OPENAI.equals(name) ? openAiCost(month) : null);
    }
}
