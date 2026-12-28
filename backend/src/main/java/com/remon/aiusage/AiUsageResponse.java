package com.remon.aiusage;

/** 관리자 화면의 AI 사용량 — 남은 양은 각 회사 계정에서만 알 수 있어, 서버가 부른 횟수와 토큰을 보여 준다 */
public record AiUsageResponse(Provider gemini, Provider openai) {

    /**
     * @param dailyLimit  하루 호출 한도(설정 값, 0 = 모름)
     * @param lastError   가장 최근 오류 한 줄 (없으면 null)
     * @param lastErrorAt 그 오류가 난 시각 (서비스 시간대, "yyyy-MM-dd HH:mm")
     * @param cost        쓴 돈 추정 (호출당 값을 아는 회사만, 아니면 null)
     */
    public record Provider(Period today, Period week, Period month, long dailyLimit,
                           String lastError, String lastErrorAt, Cost cost) { }

    /**
     * 쓴 돈 추정 — 성공한 호출 수 × 호출당 값(설정). 회사가 청구하는 금액과 조금 다를 수 있다.
     *
     * @param perCallUsd   호출 한 번(표지 한 장)의 값
     * @param monthUsd     이번 달에 쓴 돈
     * @param creditUsd    creditAsOf 날의 잔액(설정 값, 없으면 null)
     * @param remainingUsd 그 뒤로 쓴 만큼 뺀 남은 크레딧 (잔액 설정이 없으면 null)
     */
    public record Cost(double perCallUsd, double monthUsd, Double creditUsd, String creditAsOf, Double remainingUsd) { }

    public record Period(long calls, long failures, long inputTokens, long outputTokens) {
        static final Period EMPTY = new Period(0, 0, 0, 0);

        Period plus(AiUsageDaily row) {
            return new Period(calls + row.getCalls(), failures + row.getFailures(),
                    inputTokens + row.getInputTokens(), outputTokens + row.getOutputTokens());
        }
    }
}
