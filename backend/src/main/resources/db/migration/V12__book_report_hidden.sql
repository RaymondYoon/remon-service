-- 신고가 쌓인 책을 관리자가 확인할 때까지 목록에서 가린다
ALTER TABLE book ADD COLUMN report_hidden TINYINT(1) NOT NULL DEFAULT 0;
