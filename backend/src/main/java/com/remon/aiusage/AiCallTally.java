package com.remon.aiusage;

/**
 * 책 한 권을 만드는 동안 부른 AI 호출을 센다 — 생성 작업은 한 스레드에서 처음부터 끝까지 돌기 때문에 스레드에 붙여 둔다.
 * begin() 한 스레드에서 AiUsageService 에 기록되는 호출만 더해지고, 그 밖의 호출(표지 일괄 생성 등)은 세지 않는다.
 */
public final class AiCallTally {

    private static final ThreadLocal<AiCallTally> CURRENT = new ThreadLocal<>();

    private int geminiCalls;
    private int geminiFailures;
    private int openAiCalls;
    private int openAiFailures;
    private long inputTokens;
    private long outputTokens;

    private AiCallTally() {}

    public static AiCallTally begin() {
        AiCallTally tally = new AiCallTally();
        CURRENT.set(tally);
        return tally;
    }

    public static void end() {
        CURRENT.remove();
    }

    /** 토큰은 Gemini 것만 더한다 (OpenAI 그림 토큰은 값이 달라 섞지 않는다) */
    static void add(String provider, boolean failed, long input, long output) {
        AiCallTally tally = CURRENT.get();
        if (tally == null) return;
        if (AiUsageService.GEMINI.equals(provider)) {
            tally.geminiCalls++;
            if (failed) tally.geminiFailures++;
            tally.inputTokens += Math.max(0, input);
            tally.outputTokens += Math.max(0, output);
        } else if (AiUsageService.OPENAI.equals(provider)) {
            tally.openAiCalls++;
            if (failed) tally.openAiFailures++;
        }
    }

    public int geminiCalls() { return geminiCalls; }
    public int geminiFailures() { return geminiFailures; }
    public int openAiCalls() { return openAiCalls; }
    public int openAiFailures() { return openAiFailures; }
    public long inputTokens() { return inputTokens; }
    public long outputTokens() { return outputTokens; }
}
