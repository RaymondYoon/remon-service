package com.remon.aiusage;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import java.time.LocalDateTime;

/** 책 한 권을 만들 때 AI 를 몇 번 불렀고 얼마나 걸렸는지, 완성된 본문에 남은 문제 — 관리자 화면의 "최근 만든 책" */
@Entity
@Table(name = "book_generation_logs")
public class BookGenerationLog {

    public static final int ISSUES_MAX_LENGTH = 500;
    /** issues 에 여러 문제를 넣을 때의 구분자 */
    public static final String ISSUE_SEPARATOR = "\n";

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "book_id", nullable = false)
    private Long bookId;

    /** 지워진 뒤에도 무엇이었는지 알 수 있게 제목을 함께 둔다 (실패한 책은 NULL) */
    @Column(length = 255)
    private String title;

    /** DONE / FAILED */
    @Column(nullable = false, length = 10)
    private String result;

    @Column(name = "gemini_calls", nullable = false)
    private int geminiCalls;

    @Column(name = "gemini_failures", nullable = false)
    private int geminiFailures;

    @Column(name = "openai_calls", nullable = false)
    private int openAiCalls;

    @Column(name = "openai_failures", nullable = false)
    private int openAiFailures;

    @Column(name = "input_tokens", nullable = false)
    private long inputTokens;

    @Column(name = "output_tokens", nullable = false)
    private long outputTokens;

    @Column(name = "text_ms", nullable = false)
    private long textMs;

    @Column(name = "cover_ms", nullable = false)
    private long coverMs;

    @Column(name = "content_length", nullable = false)
    private int contentLength;

    @Column(name = "cover_saved", nullable = false)
    private boolean coverSaved;

    /** 자동 점검에서 나온 문제 (없으면 NULL) */
    @Column(length = ISSUES_MAX_LENGTH)
    private String issues;

    @Column(name = "created_at", nullable = false)
    private LocalDateTime createdAt;

    protected BookGenerationLog() {}

    public BookGenerationLog(Long bookId, String title, String result, AiCallTally tally, long textMs, long coverMs,
                             int contentLength, boolean coverSaved, String issues, LocalDateTime createdAt) {
        this.bookId = bookId;
        this.title = title != null && title.length() > 255 ? title.substring(0, 255) : title;
        this.result = result;
        this.geminiCalls = tally.geminiCalls();
        this.geminiFailures = tally.geminiFailures();
        this.openAiCalls = tally.openAiCalls();
        this.openAiFailures = tally.openAiFailures();
        this.inputTokens = tally.inputTokens();
        this.outputTokens = tally.outputTokens();
        this.textMs = textMs;
        this.coverMs = coverMs;
        this.contentLength = contentLength;
        this.coverSaved = coverSaved;
        this.issues = issues;
        this.createdAt = createdAt;
    }

    public Long getId() { return id; }
    public Long getBookId() { return bookId; }
    public String getTitle() { return title; }
    public String getResult() { return result; }
    public int getGeminiCalls() { return geminiCalls; }
    public int getGeminiFailures() { return geminiFailures; }
    public int getOpenAiCalls() { return openAiCalls; }
    public int getOpenAiFailures() { return openAiFailures; }
    public long getInputTokens() { return inputTokens; }
    public long getOutputTokens() { return outputTokens; }
    public long getTextMs() { return textMs; }
    public long getCoverMs() { return coverMs; }
    public int getContentLength() { return contentLength; }
    public boolean isCoverSaved() { return coverSaved; }
    public String getIssues() { return issues; }
    public LocalDateTime getCreatedAt() { return createdAt; }
}
