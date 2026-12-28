package com.remon.aiusage;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;

import java.time.LocalDate;
import java.time.LocalDateTime;

/** 외부 AI(Gemini·OpenAI)를 하루 동안 얼마나 불렀는지 — 관리자 화면의 "AI 사용량" */
@Entity
@Table(name = "ai_usage_daily",
        uniqueConstraints = @UniqueConstraint(name = "uk_ai_usage_daily", columnNames = {"usage_date", "provider"}))
public class AiUsageDaily {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "usage_date", nullable = false)
    private LocalDate usageDate;

    /** GEMINI / OPENAI */
    @Column(nullable = false, length = 20)
    private String provider;

    /** 성공·실패를 합친 호출 수 */
    @Column(nullable = false)
    private long calls;

    @Column(nullable = false)
    private long failures;

    @Column(name = "input_tokens", nullable = false)
    private long inputTokens;

    @Column(name = "output_tokens", nullable = false)
    private long outputTokens;

    @Column(name = "last_error", length = 300)
    private String lastError;

    @Column(name = "last_error_at")
    private LocalDateTime lastErrorAt;

    protected AiUsageDaily() {}

    public AiUsageDaily(LocalDate usageDate, String provider) {
        this.usageDate = usageDate;
        this.provider = provider;
    }

    public LocalDate getUsageDate() { return usageDate; }
    public String getProvider() { return provider; }
    public long getCalls() { return calls; }
    public long getFailures() { return failures; }
    public long getInputTokens() { return inputTokens; }
    public long getOutputTokens() { return outputTokens; }
    public String getLastError() { return lastError; }
    public LocalDateTime getLastErrorAt() { return lastErrorAt; }
}
