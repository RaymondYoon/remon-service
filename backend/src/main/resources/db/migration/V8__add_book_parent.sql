-- 이어 쓰기(시리즈): 어떤 책의 다음 편인지 (NULL = 독립된 책)
ALTER TABLE book ADD COLUMN parent_book_id BIGINT NULL;

CREATE INDEX idx_book_parent ON book (parent_book_id);

-- 알림 종류에 SEQUEL 추가: type 컬럼이 예전 자동 생성으로 ENUM 이 된 환경에서도 새 값이 들어가도록 VARCHAR 로 맞춘다
ALTER TABLE notifications MODIFY COLUMN type VARCHAR(20) NOT NULL;
