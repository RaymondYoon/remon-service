-- AI 사용량: Gemini·OpenAI 를 하루에 몇 번 불렀고 토큰을 얼마나 썼는지 (관리자 화면). 하루에 회사마다 한 줄
CREATE TABLE ai_usage_daily (
    id            BIGINT AUTO_INCREMENT PRIMARY KEY,
    usage_date    DATE         NOT NULL,
    provider      VARCHAR(20)  NOT NULL,
    calls         BIGINT       NOT NULL DEFAULT 0,
    failures      BIGINT       NOT NULL DEFAULT 0,
    input_tokens  BIGINT       NOT NULL DEFAULT 0,
    output_tokens BIGINT       NOT NULL DEFAULT 0,
    last_error    VARCHAR(300) NULL,
    last_error_at DATETIME(6)  NULL,
    CONSTRAINT uk_ai_usage_daily UNIQUE (usage_date, provider)
) ENGINE = InnoDB;
