-- AI 사용량 기록(V19)을 시작하기 전인 2026-12 사용분을 한 번 채운다 — 두 회사 사용량 화면(2026-12-28 확인)의 합계.
-- 날짜별 값이 없어 기록 시작 전날 한 줄로 넣는다 ("이번 달" 합계용, 남은 크레딧 계산은 2026-12-28 이후만 세므로 영향 없음)
INSERT INTO ai_usage_daily (usage_date, provider, calls, failures, input_tokens, output_tokens)
VALUES ('2026-12-27', 'GEMINI', 31, 3, 127043, 40355),
       ('2026-12-27', 'OPENAI', 9, 0, 1331, 3087)
ON DUPLICATE KEY UPDATE
    calls         = calls + VALUES(calls),
    failures      = failures + VALUES(failures),
    input_tokens  = input_tokens + VALUES(input_tokens),
    output_tokens = output_tokens + VALUES(output_tokens);
