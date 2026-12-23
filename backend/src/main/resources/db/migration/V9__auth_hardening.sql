-- 리프레시 토큰 교체(rotation): 직전 토큰과 교체 시각 — 재사용 감지와 동시 요청 허용 구간에 쓴다
ALTER TABLE refresh_tokens
    ADD COLUMN previous_token VARCHAR(255) NULL,
    ADD COLUMN rotated_at     DATETIME(6)  NULL;

CREATE INDEX idx_refresh_previous_token ON refresh_tokens (previous_token);

-- 이메일 가입 인증번호 (이메일당 1행, 코드는 해시로만 저장)
CREATE TABLE IF NOT EXISTS email_verifications (
    id         BIGINT       NOT NULL AUTO_INCREMENT PRIMARY KEY,
    email      VARCHAR(255) NOT NULL UNIQUE,
    code_hash  VARCHAR(64)  NOT NULL,
    expires_at DATETIME(6)  NOT NULL,
    attempts   INT          NOT NULL DEFAULT 0,
    sent_at    DATETIME(6)  NOT NULL
) ENGINE = InnoDB;
