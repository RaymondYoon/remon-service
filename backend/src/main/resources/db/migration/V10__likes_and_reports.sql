-- 좋아요: 책마다 좋아요 수(정렬용)와 누가 눌렀는지
ALTER TABLE book ADD COLUMN like_count BIGINT NOT NULL DEFAULT 0;

CREATE TABLE IF NOT EXISTS book_likes (
    id         BIGINT      NOT NULL AUTO_INCREMENT PRIMARY KEY,
    book_id    BIGINT      NOT NULL,
    user_id    BIGINT      NOT NULL,
    created_at DATETIME(6) NOT NULL,
    UNIQUE KEY uk_book_likes_book_user (book_id, user_id),
    KEY idx_book_likes_user (user_id)
) ENGINE = InnoDB;

-- 신고: 책 또는 리뷰 (한 사람이 같은 대상을 한 번만)
CREATE TABLE IF NOT EXISTS reports (
    id          BIGINT       NOT NULL AUTO_INCREMENT PRIMARY KEY,
    reporter_id BIGINT       NOT NULL,
    target_type VARCHAR(20)  NOT NULL,
    target_id   BIGINT       NOT NULL,
    reason      VARCHAR(30)  NOT NULL,
    detail      VARCHAR(500) NULL,
    status      VARCHAR(20)  NOT NULL,
    created_at  DATETIME(6)  NOT NULL,
    resolved_at DATETIME(6)  NULL,
    UNIQUE KEY uk_reports_reporter_target (reporter_id, target_type, target_id),
    KEY idx_reports_status (status, id)
) ENGINE = InnoDB;
