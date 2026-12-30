-- 책에 적어 둔 작가 이름이 지금 닉네임과 다른 책을 맞춘다 (닉네임을 바꿨는데 책에는 예전 이름이 남은 경우)
UPDATE book b
    JOIN `user` u ON u.id = b.published_by
SET b.author = u.nickname
WHERE u.nickname IS NOT NULL
  AND u.nickname <> ''
  AND (b.author IS NULL OR b.author <> u.nickname);
