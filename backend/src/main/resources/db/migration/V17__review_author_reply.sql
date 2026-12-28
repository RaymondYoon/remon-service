-- 작가의 리뷰 답글: 리뷰 하나에 답글 하나 (책을 만든 사람만 쓴다)
ALTER TABLE reviews ADD COLUMN author_reply TEXT NULL;
ALTER TABLE reviews ADD COLUMN author_replied_at DATETIME(6) NULL;
