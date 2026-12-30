-- 관리자가 비공개로 돌린 책 (작가만 볼 수 있고, 관리자만 풀 수 있다)
ALTER TABLE book ADD COLUMN admin_hidden TINYINT(1) NOT NULL DEFAULT 0;
