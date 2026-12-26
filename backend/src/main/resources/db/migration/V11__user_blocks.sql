-- 숨긴 작가: blocker 에게 blocked 의 책·리뷰를 보여 주지 않는다
CREATE TABLE IF NOT EXISTS user_blocks (
    id         BIGINT      NOT NULL AUTO_INCREMENT PRIMARY KEY,
    blocker_id BIGINT      NOT NULL,
    blocked_id BIGINT      NOT NULL,
    created_at DATETIME(6) NOT NULL,
    UNIQUE KEY uk_user_blocks_pair (blocker_id, blocked_id),
    KEY idx_user_blocks_blocked (blocked_id)
) ENGINE = InnoDB;
