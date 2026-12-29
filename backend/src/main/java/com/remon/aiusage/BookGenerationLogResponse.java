package com.remon.aiusage;

import java.util.Arrays;
import java.util.List;

/**
 * 관리자 화면의 "최근 만든 책" 한 줄.
 *
 * @param result      DONE / FAILED
 * @param textSeconds 본문을 쓰는 데 걸린 시간(초)
 * @param issues      자동 점검에서 나온 문제 (없으면 빈 목록)
 */
public record BookGenerationLogResponse(Long bookId, String title, String result,
                                        int geminiCalls, int geminiFailures, int openAiCalls, int openAiFailures,
                                        long inputTokens, long outputTokens, long textSeconds, long coverSeconds,
                                        int contentLength, boolean coverSaved, List<String> issues, String createdAt) {

    static BookGenerationLogResponse from(BookGenerationLog log, String createdAt) {
        List<String> issues = log.getIssues() == null || log.getIssues().isBlank() ? List.of()
                : Arrays.asList(log.getIssues().split(BookGenerationLog.ISSUE_SEPARATOR));
        return new BookGenerationLogResponse(log.getBookId(), log.getTitle(), log.getResult(),
                log.getGeminiCalls(), log.getGeminiFailures(), log.getOpenAiCalls(), log.getOpenAiFailures(),
                log.getInputTokens(), log.getOutputTokens(),
                Math.round(log.getTextMs() / 1000.0), Math.round(log.getCoverMs() / 1000.0),
                log.getContentLength(), log.isCoverSaved(), issues, createdAt);
    }
}
