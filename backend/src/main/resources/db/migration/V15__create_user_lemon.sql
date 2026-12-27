-- 레몬 잔량 표: 코드(UserLemon)는 user_lemon 을 쓰는데 만드는 마이그레이션이 없어
-- 빈 DB 에서는 서버가 뜨지 않았다 (V1 의 user_lemons 는 V3 에서 삭제).
-- 예전에 Hibernate 가 만들어 둔 표가 있는 DB(운영)에서는 아무것도 바뀌지 않는다.
CREATE TABLE IF NOT EXISTS user_lemon (
    user_id          BIGINT NOT NULL PRIMARY KEY,
    lemon_count      INT    NOT NULL,
    last_charge_date DATE
) ENGINE = InnoDB;
