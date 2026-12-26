-- 로그인 토큰 한꺼번에 끊기: 값이 올라가면 그 전에 발급한 액세스 토큰은 더 이상 통하지 않는다
ALTER TABLE `user` ADD COLUMN token_version INT NOT NULL DEFAULT 0;

-- 관리자가 한 일 기록 (로그인, 삭제, 신고 처리 등)
CREATE TABLE IF NOT EXISTS admin_audit_logs (
    id          BIGINT       NOT NULL AUTO_INCREMENT PRIMARY KEY,
    admin_email VARCHAR(255) NOT NULL,
    action      VARCHAR(40)  NOT NULL,
    target      VARCHAR(255) NULL,
    created_at  DATETIME(6)  NOT NULL,
    KEY idx_admin_audit_created (created_at)
) ENGINE = InnoDB;
