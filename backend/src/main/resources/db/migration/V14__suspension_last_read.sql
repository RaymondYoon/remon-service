-- 계정 정지: 값이 있으면 로그인할 수 없고 이미 발급한 토큰도 끊긴다
ALTER TABLE `user` ADD COLUMN suspended_at DATETIME(6) NULL;

-- 이어 읽기: 마지막으로 읽은 시각 (홈의 "읽던 책 이어서 읽기")
ALTER TABLE user_books ADD COLUMN last_read_at DATETIME(6) NULL;
