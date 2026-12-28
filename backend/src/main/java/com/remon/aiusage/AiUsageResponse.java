package com.remon.aiusage;

/** 관리자 화면의 AI 사용량 — 남은 양은 각 회사 계정에서만 알 수 있어, 서버가 부른 횟수와 토큰을 보여 준다 */
public record AiUsageResponse(Provider gemini, Provider openai) {

    /**
     * @param dailyLimit  하루 호출 한도(설정 값, 0 = 모름)
     * @param lastError   가장 최근 오류 한 줄 (없으면 null)
     * @param lastErrorAt 그 오류가 난 시각 (서비스 시간대, "yyyy-MM-dd HH:mm")
     */
    public record Provider(Period today, Period week, Period month, long dailyLimit,
                           String lastError, String lastErrorAt) { }

    public record Period(long calls, long failures, long inputTokens, long outputTokens) {
        static final Period EMPTY = new Period(0, 0, 0, 0);

        Period plus(AiUsageDaily row) {
            return new Period(calls + row.getCalls(), failures + row.getFailures(),
                    inputTokens + row.getInputTokens(), outputTokens + row.getOutputTokens());
        }
    }
}
