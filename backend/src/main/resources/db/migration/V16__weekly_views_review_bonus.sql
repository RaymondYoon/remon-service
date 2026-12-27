-- 이번 주 인기 책: 책별 하루 조회수 (조회수 합계만으로는 "최근에 많이 읽힌 책"을 알 수 없다). 30일 지난 줄은 지운다
CREATE TABLE book_daily_views (
    id        BIGINT AUTO_INCREMENT PRIMARY KEY,
    book_id   BIGINT NOT NULL,
    view_date DATE   NOT NULL,
    views     INT    NOT NULL,
    CONSTRAINT uk_book_daily_views UNIQUE (book_id, view_date),
    INDEX idx_book_daily_views_date (view_date)
) ENGINE = InnoDB;

-- 리뷰 보너스 레몬: 마지막으로 받은 날 (하루 한 번)
ALTER TABLE user_lemon ADD COLUMN last_bonus_date DATE NULL;
