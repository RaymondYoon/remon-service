-- 체험 계정(DEMO) 역할 추가: role 컬럼이 예전 자동 생성으로 ENUM('ADMIN','USER') 이 된 환경에서도 새 값이 들어가도록 VARCHAR 로 맞춘다
ALTER TABLE `user` MODIFY COLUMN role VARCHAR(255) NOT NULL;
