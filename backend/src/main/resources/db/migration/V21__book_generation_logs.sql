-- 책별 생성 기록: 책 한 권에 AI 를 몇 번 불렀고 얼마나 걸렸는지, 본문 자동 점검에서 나온 문제 (관리자 화면)
CREATE TABLE book_generation_logs (
    id              BIGINT AUTO_INCREMENT PRIMARY KEY,
    book_id         BIGINT       NOT NULL,
    title           VARCHAR(255) NULL,
    result          VARCHAR(10)  NOT NULL,
    gemini_calls    INT          NOT NULL DEFAULT 0,
    gemini_failures INT          NOT NULL DEFAULT 0,
    openai_calls    INT          NOT NULL DEFAULT 0,
    openai_failures INT          NOT NULL DEFAULT 0,
    input_tokens    BIGINT       NOT NULL DEFAULT 0,
    output_tokens   BIGINT       NOT NULL DEFAULT 0,
    text_ms         BIGINT       NOT NULL DEFAULT 0,
    cover_ms        BIGINT       NOT NULL DEFAULT 0,
    content_length  INT          NOT NULL DEFAULT 0,
    cover_saved     TINYINT(1)   NOT NULL DEFAULT 0,
    issues          VARCHAR(500) NULL,
    created_at      DATETIME(6)  NOT NULL,
    INDEX idx_book_generation_logs_book (book_id)
) ENGINE = InnoDB;
