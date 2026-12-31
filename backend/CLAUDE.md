# CLAUDE.md — Remon Service Backend 작업 규칙

## 서비스 개요
Remon은 사용자가 키워드와 간단한 조건을 입력하면
AI가 짧은 전자책/소설을 생성해주는 서비스다.

---

## 작업 범위
- 이 파일이 있는 `backend/` 폴더 내부만 읽고 수정한다.
- 상위 디렉터리(`e-book service/`, `~/`)는 접근하지 않는다.

---

## 기술 스택
- Java 17, Spring Boot 3.5.5
- Spring Security — JWT 기반 Stateless 인증
- MySQL 8 (Railway 운영) / H2 in-memory (테스트)
- Lombok, Spring Data JPA / Hibernate
- springdoc-openapi 2.8.3 (Swagger UI: `/swagger-ui.html` — 운영은 `SWAGGER_ENABLED=true` 일 때만, dev 는 항상)
- jjwt 0.12.6 (jjwt-api, jjwt-impl, jjwt-jackson)
- bucket4j-core 8.10.1 + Caffeine (API Rate Limiting, IP별 버킷 만료 캐시)
- Google Gemini API (gemini-3.5-flash-lite) — AI 책 생성 (텍스트)
- OpenAI API (`gpt-image-2.5-sunburst` — `openai.image.model`) — AI 표지 이미지 생성 (응답: b64_json)
- Cloudinary (cloudinary-http45:1.39.0) — 이미지 CDN 업로드/저장

---

## 배포 현황
- **플랫폼**: Railway
- **운영 URL**: `https://remon-service-production.up.railway.app`
- **DB**: MySQL (Railway 내부 연결)
- **빌드**: nixpacks (JDK17), `./gradlew bootJar -x test` (테스트는 CI에서 실행)
- **시작 명령**: `java -Xms128m -Xmx400m -jar build/libs/remon-backend.jar`
- **헬스체크**: `GET /actuator/health`
- `application.properties`는 git 추적 포함 (운영 시크릿은 Railway 환경변수로 주입)

---

## 패키지 구조
```
com.remon/
├── admin/              — 관리자 전용 컨트롤러 (책/리뷰 삭제, 표지 일괄 생성, 현황 숫자 `AdminStatsService`) — 서비스 계층만 호출
├── aiusage/            — AI 사용량 (AiUsageDaily 하루 한 줄, AiUsageService — 호출 기록·합계·한도 알림). Gemini·OpenAI 생성기가 호출마다 부른다
│                       책별 생성 기록 (BookGenerationLog, BookGenerationLogService, AiCallTally — 생성 스레드에서 부른 호출만 세는 ThreadLocal)
├── alert/              — 운영 알림 (OpsAlertService — 생성·표지 실패가 몰리면 관리자에게 메일, 횟수는 서버 메모리)
├── book/               — 책 CRUD, AI 생성 (비동기), 공개 탐색, 피드
│   ├── ai/             StoryTextGenerator ← GeminiTextGenerator (본문, Gemini — 호출·나누어 쓰기·응답 해석)
│   │                   StoryPrompts (프롬프트 문구 모음 — 문구는 여기서만 고친다)
│   │                   CoverImageGenerator ← OpenAiCoverImageGenerator (표지, OpenAI 이미지 모델)
│   │                   StoryPrompt (생성 입력 값 객체), GeneratedStory (제목+본문)
│   │                   StoryQualityChecker (본문 자동 점검 — 주인공 이름·조연 누락, 분량. AI 호출 없음)
│   ├── controller/     BookController.java
│   ├── dto/            BookResponse(상세, 본문 포함), BookSummaryResponse(목록, 본문 제외),
│   │                   BookStatusResponse, BookCursorResponse, GenerateBookRequest
│   ├── entity/         Book.java, BookStatus.java
│   ├── repository/     BookRepository.java (공통 JPQL 조건 상수 VISIBLE / KEYWORD_MATCH)
│   └── service/        BookService (어떤 책을 보여 줄지), BookSummaryAssembler (목록 응답 만들기 — 평점·작가·앞 편 제목을 각각 한 번에 조회),
│                       BookGenerationTask (커밋 후 생성 실행),
│                       BookGenerationFailureService (FAILED + 레몬 환불, 멱등),
│                       StaleGenerationRecoveryJob (멈춘 생성 복구), CloudinaryService,
│                       BookCoverCleanupListener (삭제 커밋 후 표지 삭제), ViewCountGuard (조회수 중복 방지),
│                       이벤트 record 2종
├── config/             — SecurityConfig, SwaggerConfig, JpaAuditingConfig, AsyncConfig(생성 전용 스레드풀 +
│                       @EnableScheduling), CacheConfig, RedisConfig(spring.cache.type=redis 일 때만),
│                       ClockConfig, BusinessTime(서비스 시간대 기준 "오늘"), DataInitializer(관리자 계정, ADMIN_PASSWORD), CloudinaryConfig
├── exception/          — GlobalExceptionHandler, ErrorCode, BusinessException, UserNotFoundException,
│                       BookNotFoundException, ErrorResponse
├── follow/             — 팔로우/언팔로우, 팔로워·팔로잉 목록
├── lemon/              — 레몬 시스템 (하루 2개 충전 — 서비스 시간대 자정 기준, 책 생성 시 소모)
├── like/               — 책 좋아요 (BookLike, LikeService, LikeController) — 수는 book.like_count 에 함께 둔다
├── report/             — 책·리뷰 신고, 내 신고 내역, 관리자 신고 목록·처리. 책에 처리 전 신고가 3건(`ReportService.AUTO_HIDE_THRESHOLD`) 쌓이면 `book.report_hidden` 을 켠다
├── block/              — 작가 숨기기 (UserBlock, BlockService, BlockController) — 목록에서 빼는 일은 BookService·ReviewService 가 UserBlockRepository 로 한다
├── share/              — 공유 미리보기 HTML (ShareController — 메신저 미리보기 봇용 og 태그)
├── trending/           — 이번 주 인기 책 (BookDailyView 하루 조회수, TrendingService — 조회 기록·순위·30일 지난 줄 삭제). 목록 만들기는 BookService.getTrendingBooks
├── library/            — 내 서재 (사용자-책 관계, 독서 상태 추적)
├── logging/            — 로그 마스킹 처리 (MaskingMessageConverter, MaskingUtil)
├── notification/       — 알림 (리뷰/팔로우 이벤트 자동 생성)
├── ratelimit/          — API 요청 제한 (bucket4j, RateLimitFilter)
├── review/             — 별점·리뷰 CRUD, 평균 평점, 작가의 답글
├── security/           — CurrentUser(컨트롤러에서 "로그인했으면 이메일, 아니면 null"), JwtTokenProvider, JwtAuthenticationFilter, SessionGuard(끊긴 토큰 거절 — 토큰의 `ver` 와 user.token_version 비교)
└── user/               — 회원가입, 로그인(JWT), 카카오 OAuth, 유저 프로필
    ├── controller/     AuthController, KakaoAuthController, UserController
    ├── entity/         User, RefreshToken, OAuthCode
    ├── repository/     UserRepository, RefreshTokenRepository, OAuthCodeRepository
    └── service/        UserService, KakaoAuthService, RefreshTokenService, OAuthCodeService,
                        AccountDeletionService (회원 탈퇴), PasswordResetService (비밀번호 찾기),
                        OAuthCodeCleanupJob (만료 코드 10분마다 삭제)
```

---

## 데이터베이스 스키마

| 테이블 | 주요 컬럼 | 비고 |
|--------|-----------|------|
| `users` | id, email, password, provider, providerId, nickname, role, created_at, nickname_change_count (default 0), nickname_changed_at (nullable), avatar (nullable, V7 — 프로필 캐릭터 키, NULL = 레몬), token_version (V13 — 올리면 그 전에 발급한 액세스 토큰이 끊긴다), suspended_at (V14 — 관리자가 정지한 시각, NULL = 정상) | email UNIQUE. role: USER/ADMIN/DEMO(체험 계정 — V18 에서 컬럼을 VARCHAR 로 맞춤) |
| `admin_audit_logs` | id, admin_email, action(LOGIN/DELETE_BOOK/DELETE_REVIEW/RESOLVE_REPORT/GENERATE_COVER(S)), target, created_at | V13 — 관리자가 한 일. 계정을 가리키지 않아(이메일 문자열) 탈퇴 정리 대상이 아니다 |
| `book` | id, title, author, content (TEXT), genre, tone, status, isAiGenerated, isPublic, publishedBy, coverImageUrl, viewCount (bigint default 0), created_at, lemon_refunded, style (V24 — 문체 PLAIN/LIVELY, NULL = 문체를 고르기 전에 만든 책 → LIVELY 로 본다), admin_hidden (V22 — 관리자가 비공개로 돌린 책. 남에게 열려 있는지는 `Book.isOpen()` = isPublic && !adminHidden 으로 본다), parent_book_id (V8 — 이어 쓰기의 앞 편, NULL = 독립된 책), report_hidden (V12 — 신고가 쌓여 목록에서 가린 책) | status: PENDING/GENERATING/DONE/FAILED — created_at·lemon_refunded 는 V6 |
| `user_books` | id, user_id, book_id, status, lastReadPage, savedAt, last_read_at (V14 — 마지막으로 읽은 시각) | UNIQUE(user_id, book_id); status: SAVED/READING/DONE |
| `reviews` | id, book_id, user_id, rating (1–5), content (TEXT), createdAt, author_reply (TEXT)·author_replied_at (V17 — 작가의 답글, 없으면 NULL) | UNIQUE(book_id, user_id) — 중복 방지 |
| `follows` | id, follower_id, following_id, createdAt | UNIQUE(follower_id, following_id) |
| `notifications` | id, receiverId, senderId, type, message, bookId, isRead, createdAt | type: REVIEW/FOLLOW/LIKE/BOOK_GENERATED/SEQUEL/NEW_BOOK/REVIEW_REPLY — 책 삭제 시 함께 삭제. LIKE 는 (받는 사람, 누른 사람, 책)마다 한 번만 |
| `user_lemons` | userId (PK), lemonCount, lastChargeDate, last_bonus_date (V16 — 리뷰 보너스를 마지막으로 받은 날) | 유저 1명당 1행 |
| `refresh_tokens` | id, email, token, expiryDate, previous_token, rotated_at (V9 — 교체 전 토큰과 교체 시각) | email 인덱스 |
| `email_verifications` | id, email, code_hash, expires_at, attempts, sent_at | email UNIQUE — V9 |
| `book_likes` | id, book_id, user_id, created_at | UNIQUE(book_id, user_id) — V10. 책의 `like_count`(V10)와 함께 바뀐다 |
| `reports` | id, reporter_id, target_type(BOOK/REVIEW), target_id, reason, detail, status(OPEN/RESOLVED), created_at, resolved_at | UNIQUE(reporter_id, target_type, target_id) — V10 |
| `user_blocks` | id, blocker_id, blocked_id, created_at | UNIQUE(blocker_id, blocked_id) — V11. blocker 에게 blocked 의 책·리뷰를 보여 주지 않는다 |
| `book_daily_views` | id, book_id, view_date, views | UNIQUE(book_id, view_date) — V16. 책별 하루 조회수(이번 주 인기 책). 책 삭제 시 함께 삭제, 30일 지나면 삭제 |
| `ai_usage_daily` | id, usage_date, provider(GEMINI/OPENAI), calls, failures, input_tokens, output_tokens, last_error, last_error_at | UNIQUE(usage_date, provider) — V19. 기록 시작 전 2026-12 사용분은 V20 이 2026-12-27 한 줄로 채웠다. 사용자·책을 가리키지 않아 탈퇴·책 삭제 정리 대상이 아니다 |
| `book_generation_logs` | id, book_id, title, result(DONE/FAILED), gemini_calls, gemini_failures, openai_calls, openai_failures, input_tokens, output_tokens, text_ms, cover_ms, content_length, cover_saved, issues(줄바꿈으로 구분), created_at | V21. 책 한 권의 생성 기록. 책 삭제 시 `BookDeletedEvent` 를 받아 함께 삭제(`BookGenerationLogService.onBookDeleted`). 사용자를 가리키지 않는다 |
| `oauth_codes` | id, code (UUID), email, access_token (TEXT), refresh_token (TEXT), expires_at, created_at | code UNIQUE, 30초 유효 — V5 마이그레이션 |

---

## API 엔드포인트 전체 목록

### 인증 (`/api/auth`, `/api/users`)
| Method | Endpoint | 설명 | Auth |
|--------|----------|------|------|
| POST | `/api/users/register` | 회원가입 — 인증이 켜져 있으면 `emailCode` 필수 | 불필요 |
| POST | `/api/users/login` | 로그인 → accessToken + refreshToken 반환. 같은 이메일에 같은 IP 가 15분 동안 10번(전체 50번) 틀리면 15분 동안 429 `TOO_MANY_REQUESTS` (`AuthAbuseGuard`) | 불필요 |
| POST | `/api/users/logout` | 로그아웃 — 리프레시 토큰 삭제 + 이미 발급한 액세스 토큰도 바로 끊는다(모든 기기) | 필요 |
| POST | `/api/auth/refresh` | 재발급 → `{ accessToken, refreshToken }` (리프레시 토큰도 새로 바뀜) | refreshToken |
| GET | `/api/auth/email-verification` | 이메일 가입에 인증번호가 필요한지 `{ required }` | 불필요 |
| POST | `/api/auth/email-code` | 가입 인증번호 메일 발송 `{ email }` (204) — 1분에 한 번·한 시간 5번. 이미 가입된 이메일이어도 똑같이 204(그 메일함으로 안내만 보낸다 — 가입 여부를 응답으로 알려 주지 않는다) | 불필요 |
| POST | `/api/auth/password-reset/code` | 비밀번호 찾기 인증번호 메일 `{ email }` (204) — 가입하지 않은 이메일·1분 안 재요청도 똑같이 204(보내지 않음). 카카오로만 가입한 계정에는 안내 메일 | 불필요 |
| POST | `/api/auth/password-reset` | `{ email, code, newPassword(8~72자) }` (204) — 인증번호가 맞으면 비밀번호를 바꾸고 그 계정의 리프레시 토큰을 모두 지운다 | 불필요 |
| GET | `/api/auth/kakao` | 카카오 OAuth 시작 | 불필요 |
| GET | `/api/auth/kakao/callback` | 카카오 OAuth 콜백 → 단기 코드 발급 후 redirect | 불필요 |
| POST | `/api/auth/demo` | 체험 계정으로 들어가기 → accessToken 만(리프레시 토큰 없음, `demo.session-minutes` 기본 120분). `demo.enabled=false` 면 404 | 불필요 |
| POST | `/api/auth/code-exchange` | 단기 코드(UUID) → accessToken + refreshToken 교환 | 불필요 |

### 유저 (`/api/users`)
| Method | Endpoint | 설명 | Auth |
|--------|----------|------|------|
| GET | `/api/users/me` | 내 계정 정보 `{ id, email, nickname, avatar, role }` | 필요 |
| GET | `/api/users/{userId}/profile` | 유저 프로필 + 팔로우 상태 | 선택 |
| GET | `/api/users/me/lemon` | 내 레몬 잔량 + 오늘 사용 횟수 | 필요 |
| PATCH | `/api/users/me/nickname` | 닉네임 변경 | 필요 |
| PATCH | `/api/users/me/avatar` | 프로필 캐릭터 변경 `{ "avatar": "cat" }` — `user.entity.Avatar` 의 키만 허용 (웹 `components/Avatar.jsx` 와 같은 키) | 필요 |
| DELETE | `/api/users/me` | 계정 삭제 — `AccountDeletionService`: 내가 만든 책과 리뷰·팔로우·알림·좋아요·신고·숨김·서재·레몬·토큰까지 한 트랜잭션에서 삭제. 단, 다른 사람이 다음 편을 쓴 공개 책은 작가 이름을 "탈퇴한 사용자"로 바꿔 남긴다(`publishedBy` NULL — `BookService.deleteAllBooksOf`) | 필요 |

### 책 (`/api/books`)
| Method | Endpoint | 설명 | Auth |
|--------|----------|------|------|
| GET | `/api/books/my` | 내가 만든 책 목록 (본문 제외) — `readerCount`(읽기 시작했거나 다 읽은 사람)·`finishedCount`(다 읽은 사람) 포함, 작가 본인·담아만 둔 사람 제외 | 필요 (비로그인 401) |
| GET | `/api/books/explore` | 공개 책 탐색 | 불필요 |
| GET | `/api/books/trending` | 이번 주 인기 책 최대 10권 — 최근 7일의 조회수 + 좋아요×3 + 리뷰×3 순(`TrendingService`, 순위는 5분 기억 `trending.cache-seconds`). 숨긴 작가·비공개·가려진 책 제외 | 불필요 |
| GET | `/api/books/feed` | 팔로잉 유저 책 피드 (본문 제외) | 필요 (비로그인 401) |
| GET | `/api/books/liked` | 내가 좋아요한 책 (최근에 누른 것부터 — 남의 비공개·가려진 책 제외). `SecurityConfig` 에서 `/api/books/*` permitAll 보다 먼저 선언 | 필요 (비로그인 401) |
| GET | `/api/books/cursor` | 커서 기반 책 목록 (`cursor`, `keyword`, `size`(최대 50), `sort=latest\|rating\|views\|likes` — rating/views/likes 는 상위 size개) | 불필요 |
| GET | `/api/books/{id}` | 책 상세 (조회수 +1 — 같은 사용자/IP 는 24시간에 1회만 집계). 미완성·비공개 책은 만든 사람 외에는 404 | 불필요 |
| GET | `/api/books/{id}/series/all` | 시리즈 전체 — 시리즈 안의 아무 책 id 로 첫 편부터 이어 쓴 모든 편(`episode` = 몇 번째 편, 1부터. 같은 편수에 여러 권이면 갈래). 편수마다 한 번 조회, 최대 100권·30편. 숨긴 작가의 책과 그 뒤는 뺀다 | 불필요 |
| GET | `/api/books/by-author/{userId}` | 한 작가의 공개 책 최신순(작가 프로필) — 내가 숨긴 작가면 빈 목록 | 불필요 |
| GET | `/api/books/{id}/series` | 시리즈 — 첫 편부터 이 책까지 순서대로 (공개·완성된 책만, 중간이 비공개면 거기부터) | 불필요 |
| PATCH | `/api/books/{id}` | 내 책 수정 `{ title, content, isPublic }` — 보낸 값만 바꿈, 완성된 내 책만 (남의 책 403, 미완성 400) | 필요 |
| POST · DELETE | `/api/books/{id}/like` | 좋아요 / 취소 → `{ liked, likeCount }` (여러 번 눌러도 한 번만 반영, 남의 비공개·미완성 책은 404). 처음 누르면 작가에게 `LIKE` 알림 | 필요 |
| POST | `/api/books/{id}/cover` | 내 책 표지 다시 만들기 — 레몬 1개, 202, 백그라운드. 실패하면 환불 (`CoverRegenerationService`) | 필요 |
| GET | `/api/books/{id}/cover/status` | 표지 다시 만들기 상태 `{ status: IDLE/RUNNING/DONE/FAILED, coverImageUrl }` — 내 책만. 상태는 서버 메모리(30분) | 필요 |
| GET | `/api/books/{id}/sequels` | 이 책을 이어 쓴 다음 편 목록 (공개·완성된 책, 작가 닉네임 포함) | 불필요 |
| GET | `/api/books/{id}/recommendations` | 다음에 읽을 책 3권까지 — 같은 작가 한 권 먼저, 나머지는 같은 장르(좋아요·조회수 순). 내가 만든 책·읽기 시작한 책·숨긴 작가·이 책의 다음 편 제외. 읽을 수 없는 책은 404 | 불필요 |
| GET | `/api/books/{id}/status` | AI 생성 상태 + step (TEXT/IMAGE/DONE/FAILED) — 생성 중인 책은 본인만(403) | 필요 |
| GET | `/api/books/{id}/stream` | 생성 실시간 스트림 (SSE, `text/event-stream`) — 본인 책만. 이벤트: snapshot / title / delta / reset / step / done / failed (step: TEXT / REVISE / IMAGE) | 필요 |
| POST | `/api/books/generate` | AI 책 생성 (202 Accepted, 비동기) | 필요 |
| DELETE | `/api/books/{id}` | 책 삭제 | 필요 |

### 서재 (`/api/library`)
| Method | Endpoint | 설명 | Auth |
|--------|----------|------|------|
| GET | `/api/library` | 내 서재 목록 | 필요 |
| GET | `/api/library/my-reading-book-ids` | 읽기 시작한 bookId 목록 (READING+DONE) — 홈 ✓ 배지용 | 필요 |
| POST | `/api/library` | 서재에 책 추가 (SAVED 상태) | 필요 |
| PATCH | `/api/library/{bookId}/status` | 독서 상태 변경 | 필요 |
| PATCH | `/api/library/{bookId}/start-reading` | 읽기 시작 (upsert: 서재 없으면 READING으로 자동 추가) | 필요 |
| PATCH | `/api/library/{bookId}/page` | 현재 페이지 저장 | 필요 |
| PATCH | `/api/library/{bookId}/finish` | 완독 처리 (DONE) | 필요 |
| DELETE | `/api/library/{bookId}` | 서재에서 제거 | 필요 |

### 리뷰 & 별점 (`/api/books/{bookId}/reviews`)
| Method | Endpoint | 설명 | Auth |
|--------|----------|------|------|
| GET | `/api/books/{bookId}/reviews` | 리뷰 목록 — 비공개·미완성 책은 만든 사람 외에는 404 | 불필요 |
| POST | `/api/books/{bookId}/reviews` | 리뷰 작성 (rating 1–5, 내용 1000자 이하) — 내가 만든 책·완성되지 않은 책은 400. 감상이 10자 이상이면 보너스 레몬(하루 한 번) — 응답 `lemonRewarded` | 필요 |
| DELETE | `/api/books/{bookId}/reviews/{reviewId}` | 리뷰 삭제 | 필요 |
| PUT · DELETE | `/api/books/{bookId}/reviews/{reviewId}/reply` | 작가의 답글 쓰기·고치기 `{ content }`(500자) / 삭제(204) — 이 책을 만든 사람만(아니면 403). 처음 달 때만 리뷰 쓴 사람에게 `REVIEW_REPLY` 알림(bookId 포함). 리뷰 응답의 `reply`·`repliedAt` | 필요 |

### 신고 · 공유 미리보기
| Method | Endpoint | 설명 | Auth |
|--------|----------|------|------|
| POST | `/api/reports` | 책·리뷰 신고 `{ targetType: BOOK\|REVIEW, targetId, reason, detail }` (201) — reason: INAPPROPRIATE/HATE/SPAM/COPYRIGHT/OTHER, 같은 대상 두 번은 400. 하루 20건까지. 책에 처리 전 신고가 3건(가입한 지 24시간이 지난 계정의 것만 센다) 쌓이면 목록에서 가린다(`VISIBLE` 조건·`isListed` — 상세 주소로는 열림) | 필요 |
| GET | `/api/reports/my` | 내가 한 신고 내역 (status OPEN/RESOLVED, 대상이 지워졌으면 제목 null) | 필요 |
| GET | `/api/blocks` | 내가 숨긴 작가 목록 `[{ userId, nickname, avatar, blockedAt }]` | 필요 |
| POST · DELETE | `/api/blocks/{userId}` | 작가 숨기기 / 해제 (204, 여러 번 눌러도 한 번만) — 숨기면 팔로우도 끊는다. 책 목록(`/api/books`, `cursor`, `explore`, `feed`, `sequels`)과 리뷰 목록에서 빠진다(쪽을 읽은 뒤 빼므로 쪽이 덜 찰 수 있음). 상세 주소로는 열린다 | 필요 |
| GET | `/api/admin/reports` | 처리 전 신고 목록 (대상이 지워진 신고는 자동으로 닫힘) — `reportCount`(같은 대상의 처리 전 신고 수), `hidden`(가려진 책) 포함 | 필요 (ADMIN) |
| PATCH | `/api/admin/reports/{id}/resolve` | 처리 완료 — 같은 대상의 다른 신고도 함께 닫고, 가려졌던 책은 다시 보이게 한다 (204) | 필요 (ADMIN) |
| GET | `/share/book/{id}` | 공유 미리보기 HTML(og 태그). 웹의 `/book/:id` 중 미리보기 봇 요청만 `frontend/vercel.json` 이 여기로 넘긴다. 비공개·미완성·없는 책은 기본 안내 | 불필요 |

### 팔로우 (`/api/follow`)
| Method | Endpoint | 설명 | Auth |
|--------|----------|------|------|
| POST | `/api/follow/{userId}` | 팔로우 | 필요 |
| DELETE | `/api/follow/{userId}` | 언팔로우 | 필요 |
| GET | `/api/follow/{userId}/followers` | 팔로워 목록 | 불필요 |
| GET | `/api/follow/{userId}/following` | 팔로잉 목록 | 불필요 |

### 알림 (`/api/notifications`)
| Method | Endpoint | 설명 | Auth |
|--------|----------|------|------|
| GET | `/api/notifications` | 알림 목록 | 필요 |
| GET | `/api/notifications/unread-count` | 읽지 않은 알림 수 | 필요 |
| PATCH | `/api/notifications/{id}/read` | 알림 읽음 처리 | 필요 |
| PATCH | `/api/notifications/read-all` | 전체 읽음 처리 | 필요 |

### 관리자 (`/api/admin`)
| Method | Endpoint | 설명 | Auth |
|--------|----------|------|------|
| GET | `/api/admin/users` | 가입자 목록 `?keyword=`(이메일·닉네임) — 최근 가입한 사람부터 200명 `[{ id, email, nickname, avatar, provider, role, joinedAt, bookCount }]` | 필요 (ADMIN) |
| POST · DELETE | `/api/admin/users/{id}/suspend` | 계정 정지 / 해제 (204) — 정지한 계정의 책은 목록에서 빠진다(`BookRepository.VISIBLE` — 상세 주소로는 열림, 해제하면 다시 보임). 정지하면 리프레시 토큰 삭제 + `SessionGuard` 가 토큰을 바로 거절, 로그인·카카오·재발급은 403 `ACCOUNT_SUSPENDED`. 관리자 계정은 400 (`AdminUserService`) | 필요 (ADMIN) |
| GET | `/api/admin/audit` | 관리자가 한 일 기록 최근 50개 `[{ id, adminEmail, action, target, createdAt }]` | 필요 (ADMIN) |
| GET | `/api/admin/ai-usage` | AI 사용량 `{ gemini, openai }` — 각각 `{ today, week, month: { calls, failures, inputTokens, outputTokens }, dailyLimit, lastError, lastErrorAt, cost }`(`cost` 는 OpenAI 만 — `{ perCallUsd, monthUsd, creditUsd, creditAsOf, remainingUsd }`, 성공한 호출 수 × 장당 값으로 어림). "오늘"은 서비스 시간대 날짜, month 는 이번 달 1일부터 | 필요 (ADMIN) |
| GET | `/api/admin/generations` | 최근 만든 책 30권 `[{ bookId, title, result, geminiCalls, geminiFailures, openAiCalls, openAiFailures, inputTokens, outputTokens, textSeconds, coverSeconds, contentLength, coverSaved, issues[], createdAt }]` — 토큰은 Gemini 것만, `issues` 는 본문 자동 점검 결과 | 필요 (ADMIN) |
| GET | `/api/admin/stats` | 현황 숫자 `{ users, newUsersToday, newUsersWeek, books, booksToday, failedToday, generating, openReports, hiddenBooks, reviews, likes }` — "오늘"은 `BusinessTime.startOfToday()` | 필요 (ADMIN) |
| DELETE | `/api/admin/books/{id}` | 책 삭제 (관리자) | 필요 (ADMIN) |
| POST · DELETE | `/api/admin/books/{id}/hide` | 책을 비공개로 돌리기 / 다시 공개 (204) — `book.admin_hidden`. 작가와 관리자만 볼 수 있고(관리자는 상세 조회만) 작가가 공개로 바꿔도 풀리지 않는다 | 필요 (ADMIN) |
| GET | `/api/admin/books/hidden` | 관리자가 비공개로 돌린 책 `[{ id, title, author }]` | 필요 (ADMIN) |
| PATCH | `/api/admin/users/{id}/nickname` | 닉네임 바꾸기 `{ nickname }` (204, 이미 있으면 400) — 책의 작가 이름도 함께 바뀌고 주 2회 제한에 넣지 않는다 | 필요 (ADMIN) |
| DELETE | `/api/admin/reviews/{id}` | 리뷰 삭제 (관리자) | 필요 (ADMIN) |
| POST | `/api/admin/books/{id}/cover` | 책 한 권 표지 (재)생성 — DONE 책만, 기존 표지 덮어씀 (202, 백그라운드) | 필요 (ADMIN) |
| POST | `/api/admin/books/generate-covers` | 표지 없는 DONE 책 표지 일괄 생성 (202, 백그라운드) | 필요 (ADMIN) |

---

## 인증 방식
- **일반 로그인**: `POST /api/users/login` → accessToken(15분) + refreshToken(7일) 발급
- **카카오 로그인**: OAuth 2.0 → JWT 발급 → 30초 단기 코드로 프론트 `/oauth-callback?code=...` redirect → `POST /api/auth/code-exchange`로 토큰 교환
- **토큰 재발급**: `POST /api/auth/refresh` → 새 accessToken + **새 refreshToken** (`RefreshTokenService.rotate`). 클라이언트는 둘 다 저장해야 한다
  - 이미 교체된 예전 토큰이 30초(겹친 요청 허용 시간) 뒤에 다시 오면 그 계정의 토큰을 모두 지우고 400 — 다시 로그인
- **카카오 state**: `/api/auth/kakao` 가 만든 값을 `kakao_oauth_state` 쿠키(HttpOnly, 10분)에 넣고 콜백에서 비교. 실패는 프론트로 `?error=cancelled|state|email_exists`
- **계정 합치지 않음**: 카카오 이메일로 이미 가입한 계정이 있으면 `EmailAlreadyRegisteredException` → `error=email_exists`
  - 예외: `kakao.link-accounts-created-before`(기본 2026-12-24) 전에 만든 이메일 계정은, 카카오가 이메일을 확인해 줬을 때(`is_email_valid`·`is_email_verified`) 같은 계정에 카카오를 묶는다(`User.linkKakao`, 비밀번호 유지) — 예전 자동 연결로 쓰던 사람이 로그인하지 못하게 되는 것을 막는다. 관리자·이미 카카오에 묶인 계정은 제외
- **이메일 인증번호** (`EmailVerificationService`): 6자리, SHA-256 해시로 저장, 10분 유효, 재요청 1분, 5번 틀리면 폐기. `VerificationMailSender.isConfigured()`(mail.api-key + mail.from, 또는 mail.log-only)일 때만 필수
- **비밀번호 찾기** (`PasswordResetService`): 가입용과 같은 `email_verifications` 표를 쓴다(가입용은 가입 전 이메일, 찾기용은 가입된 이메일이라 겹치지 않는다). 가입 여부를 응답으로 알려 주지 않는다
- **보호 엔드포인트**: `Authorization: Bearer <accessToken>` 헤더 필수
- **토큰 바로 끊기** (`SessionGuard`): 액세스 토큰의 `ver` 가 `user.token_version` 과 다르면 로그인하지 않은 요청으로 다룬다(401). 로그아웃·비밀번호 재설정 때 `revokeAll`, 탈퇴 때 `accountDeleted`. 세대는 1분 동안 메모리에 기억(끊을 때는 바로 바꿈). `ver` 가 없는 예전 토큰은 0
- **남용 방지** (`AuthAbuseGuard`, 서버 메모리): 로그인 실패 잠금, 같은 IP 가입 하루 `signup.max-per-ip-per-day`(기본 10, dev 1000)
- **읽을 수 있는 책**: 책을 대상으로 하는 새 기능은 `Book.isReadableBy(userId)`(내 책이거나 완성된 공개 책)를 먼저 확인하고 아니면 `BookNotFoundException` — `OwnershipAccessTest` 에 한 줄 추가
- **보안 헤더** (`SecurityConfig`): HSTS, `Referrer-Policy: no-referrer`, API 응답 CSP `default-src 'none'`(`/share/**`·Swagger 제외 — 스크립트가 필요)
- **체험 계정** (`DemoAccountService`, `DemoRestrictionFilter`): 역할 `DEMO` 인 공용 계정 하나(`demo.email`, 비밀번호 없음)를 여럿이 함께 쓴다. 필터가 GET 과 `/api/library/**`·`/api/notifications/**`·로그아웃만 통과시키고 나머지는 403 `DEMO_RESTRICTED` — **체험 계정에 열어 줄 쓰기 API 는 이 필터의 목록에 추가**한다. 로그아웃은 `revokeAll` 을 하지 않는다(다른 체험 사용자가 끊기지 않게). 비밀번호 찾기 메일·완독률 집계에서 제외
- 세션 정책: STATELESS
- JWT secret: Base64 인코딩 적용
- RefreshToken: DB 저장, 발급 시 deleteByEmail + flush 후 새로 save
- 인증 없음/만료 토큰 → **401** `{"error":"로그인이 필요합니다."}` (클라이언트가 토큰 재발급), 로그인했지만 권한 부족 → **403**

---

## 오류 응답
```json
{ "error": "책을 찾을 수 없습니다. id=99", "code": "BOOK_NOT_FOUND" }
{ "error": "입력값 검증 실패", "code": "VALIDATION_FAILED", "fields": { "email": "..." } }
```
- 클라이언트는 `error`(메시지)를 표시하고, 분기가 필요하면 `code`를 사용한다
- 도메인 오류는 `BusinessException(ErrorCode)` 로 던진다 — 상태 코드는 `ErrorCode`에 정의
  (USER_NOT_FOUND·BOOK_NOT_FOUND·REVIEW_NOT_FOUND 404, ACCESS_DENIED 403, LEMON_INSUFFICIENT 400, TOO_MANY_REQUESTS 429)
- 이메일로 사용자 조회는 `userRepository.getByEmail(email)` (없으면 UserNotFoundException)
- 아직 전용 예외가 없는 곳의 `IllegalStateException`/`IllegalArgumentException` 은 400 `INVALID_REQUEST`, `NoSuchElementException` 은 404 `NOT_FOUND`

---

## AI 책 생성 API
```
POST /api/books/generate
Authorization: Bearer <token>
{
  "keywords": ["우주", "고양이", "모험", "시간여행"],  // 최대 4개
  "genre": "SF",
  "tone": ["WARM", "MYSTERIOUS"],        // 분위기 다중 선택, 최대 2개 (10종: WARM/DARK/HUMOROUS/MYSTERIOUS/MELANCHOLY/TENSE/EPIC/BRUTAL/DREAMY/CYNICAL)
  "ending": "HAPPY",                      // HAPPY | SAD | OPEN (선택, 기본 HAPPY)
  "protagonistNames": ["지우", "하늘"],  // 선택, 최대 3명, 비워두면 AI가 결정
  "protagonistTrait": ["비밀이 있는", "천재적인"],  // 선택, 최대 3개 (17종)
  "viewpoint": "1인칭",                  // "1인칭" | "3인칭" (선택, 기본 "3인칭")
  "style": "PLAIN",                      // 문체 "PLAIN"(담백한 소설, 기본) | "LIVELY"(톡톡 튀는 이야기) — 이어 쓰기는 앞 편을 따른다
  "synopsis": "두 소년이 시간여행 장치를 발견한다",  // 한 줄 시놉시스 (선택)
  "characters": ["박사 김현우", "외계인 제로"]       // 조연 등장인물, 최대 4명 (선택)
}
→ 202 Accepted + { "id": 123 }
```
- 레몬 차감 + Book을 PENDING 으로 저장 → `BookGenerationRequestedEvent` 발행 → **트랜잭션 커밋 후**(`@TransactionalEventListener(AFTER_COMMIT)`) 생성 스레드풀에 작업 등록 (큐 포화로 거절되면 즉시 FAILED + 환불)
- 상태 흐름: `PENDING → GENERATING(시작) → GENERATING(텍스트 완료) → DONE(이미지 포함)/FAILED`
- 모든 상태 변경은 **조건부 UPDATE** (`transitionStatus(id, from, to)`, `saveGeneratedText`는 GENERATING 일 때만) — 그 사이 FAILED 처리·삭제된 책을 덮어쓰거나 되살리지 않음
- **실패 시**: `BookGenerationFailureService.failAndRefund` — FAILED 전환 + 레몬 1개 환불, `lemon_refunded` 플래그로 중복 환불 방지
- **멈춘 작업 복구**: `StaleGenerationRecoveryJob` — 서버 시작 시 + 5분마다, `created_at` 이 15분보다 오래된 PENDING/GENERATING 을 FAILED + 환불 (`book.generation.stale-after-minutes`, `book.generation.recovery-interval-ms`)
- 알림(`BOOK_GENERATED`)은 이미지 처리 완료 후 발송 (이미지 실패 시에도 발송, 책 자체는 완성). 이어서 공개 책이면 작가의 팔로워에게 `NEW_BOOK`(`NotificationService.notifyFollowersOfNewBook`, 500명까지)
- 클라이언트는 `GET /api/books/{id}/status`를 폴링하여 완료 감지 — DONE 수신 시 coverImageUrl 포함된 완성 책
- **실시간 스트리밍(SSE)**: `GeminiTextGenerator` 가 `streamGenerateContent?alt=sse` 로 받아 `StoryStreamParser`(`[TITLE]`/`[CONTENT]` 조각 해석) → `GenerationProgressHub`(책별 제목·본문 누적 + `SseEmitter` 구독자에게 전달) 로 흘려보낸다
  - 생성 도중 접속·재접속한 구독자는 `snapshot` 으로 지금까지의 내용을 먼저 받는다. 15초마다 keep-alive 주석 전송
  - 스트리밍 호출이 실패하면 `reset` 이벤트 후 일반 호출(재시도 포함)로 대체 — 최종 저장 내용은 항상 생성기 반환값 기준
  - 진행 정보는 인스턴스 메모리에만 있다. 완료/실패 판정은 여전히 DB 상태(폴링)가 기준이고 스트림은 표시용
  - `SecurityConfig`: SSE 의 ASYNC 디스패치는 재인가하지 않도록 `dispatcherTypeMatchers(ASYNC).permitAll()`
- AI 모델: `gemini-3.5-flash-lite` (연결 10초 / 읽기 `gemini.timeout-ms`=120초, 500·503 은 3초 간격 최대 3회 시도), API 키는 `x-goog-api-key` 헤더로 전달
- 응답 파싱: JSON 대신 `[TITLE]` / `[CONTENT]` 구분자 방식 (소설 본문 내 따옴표·쉼표 파싱 오류 방지)
- 분량: 6000자 내외 (프롬프트: 공백 포함 5500~6500자 + "7개 장면 × 약 800~900자" 구성 지시 — 모델이 글자 수보다 구조를 더 잘 따른다)
- **나누어 쓰기** (`gemini.parts`, 기본 3 / 1 이면 한 번에): 한 번의 응답은 2000~3000자에서 끝나므로 장면 1~3(결말 금지) → 같은 대화(contents: user·model·user…)에 이어 장면 4~5(반전, 결말 금지) → 장면 6~7(클라이맥스·결말)을 요청해 이어 붙인다. 실패하면 한 번에 쓰는 방식으로 대체
  - 결말 전 분량이 `gemini.length-before-ending`(기본 4000자)보다 모자라면 결말 없는 장면을 최대 2번 더 요청한다. 이어 쓰기 호출이 글을 받기 전에 실패하면(503 등) 5초·15초 뒤 두 번 재시도
- **분량 보정**: 본문이 `gemini.min-content-length`(기본 4500자)보다 짧으면 줄거리·인물·결말을 유지한 채 보강해 **한 번 다시 쓴다** (이어쓰기가 아니라 다시 쓰기 — 이미 결말이 있으므로)
  - 스트림에는 `step: REVISE` + `reset` 후 다시 쓴 본문이 흘러간다 (화면 문구 "이야기를 더 풍성하게 다듬고 있어요")
  - 다시 쓴 결과가 `finishReason != STOP`(출력 한도로 잘림)이거나 원문보다 길지 않으면 원래 본문 사용 — 보강 실패로 책 생성이 실패하지는 않는다
  - 제목은 항상 처음 것을 유지, `maxOutputTokens` 16384 (3.5-flash-lite 는 사고 토큰도 한도에 포함)
- **등장인물·일관성**: 주인공 이름·조연을 넣었으면 첫 프롬프트에서 "이름이 본문에 반드시 나올 것 / 조연은 한 명도 빠뜨리지 말 것"을 시키고, 이어 쓰는 요청마다 `StoryPrompts.withCast` 로 "등장인물 확인" 한 줄을 붙인다. `CONTINUE_RULES` 는 이어 쓰기 전에 인물의 위치·가진 물건·아는 사실을 정리하게 한다 (나누어 쓰는 이음매에서 설정이 어긋나던 문제 대응)
- **자동 점검** (`StoryQualityChecker`): 이어 쓰는 요청을 보내기 직전에 지금까지 쓴 글에 아직 없는 주인공 이름·조연을 찾아 `withCast(prompt, sp, written)` 가 "지금까지 쓴 본문을 확인한 결과: … 아직 한 번도 나오지 않았다"를 덧붙인다(추가 호출 없음). 완성된 뒤에는 `BookGenerationTask` 가 다시 확인해 남은 문제(이름·조연 누락, 4000자 미만)를 `book_generation_logs.issues` 에 남긴다 — 책을 고치거나 다시 쓰지는 않는다
- **책별 기록**: `BookGenerationTask.run` 이 `AiCallTally.begin()` ~ `end()` 사이의 호출 수·토큰과 본문·표지 시간을 `BookGenerationLogService.save` 로 남긴다(성공·실패 모두, 저장 실패는 무시). dev 의 가짜 생성기는 호출 수가 0 으로 남는다
- **호출 수**: 책 한 권에 Gemini 4번(본문 3 + 표지 설명 1)이 기본, 분량이 모자라면 장면 추가 최대 2번 + 보강 1번까지 7번. 호출마다 `AiUsageService` 에 기록(스트리밍은 마지막 이벤트의 `usageMetadata`, 출력 토큰에 사고 토큰 포함)
- 표지 장면 설명: 그리기 전에 `StoryTextGenerator.describeCover`(Gemini, 문구는 `StoryPrompts.coverBrief`)로 주인공 성별·나이대·겉모습·배경을 영어 2~3문장으로 뽑아 그림 요청에 쓴다 — 본문 앞부분만 보고 그리면 주인공 성별이 바뀌던 문제 대응. 실패하면 본문 앞 700자
- 목록 응답(`BookSummaryResponse`)의 `reviewCount` — 리뷰 수(평균 별점과 같은 쿼리에서 함께 읽는다)
- 목록 응답(`BookSummaryResponse`)의 `parentTitle` — 이어 쓴 책의 앞 편 제목(공개·완성된 앞 편만, 한 번에 조회)
- 표지: `openai.image.model`(기본 `gpt-image-2.5-sunburst`, 환경변수 `OPENAI_IMAGE_MODEL`), 1024x1536, `openai.image.quality`=medium, 읽기 타임아웃 `openai.image.timeout-ms`=180초 (실패해도 책은 DONE)
- 생성 시 레몬 1개 소모 (서버측 처리)
- **이어 쓰기**: 요청에 `parentBookId` 를 넣으면 그 책의 다음 편으로 만든다 — 앞 편은 DONE 이고 공개(또는 내 책)여야 하며(아니면 400, 레몬 차감 전 확인), 앞 편 제목·본문(최대 8000자, 넘으면 뒷부분)을 `StoryPrompt.withPrevious` 로 프롬프트에 싣는다. 장르는 요청 값 대신 앞 편의 장르를 쓰고(`withGenre`, 앞 편에 장르가 없을 때만 요청 값), 프롬프트는 요청의 시점을 쓰지 않고 앞 편의 시점·주인공을 따르게 한다. 완성되면 앞 편 작가에게 `SEQUEL` 알림(본인이 이어 쓴 경우 제외). 앞 편 삭제 시 `detachSequels` 로 연결만 끊는다
- 입력 정리(`StoryPrompt.clean`): 줄바꿈·제어 문자·`[TITLE]`/`[CONTENT]`·`===` 를 지운다 — 프롬프트에 새 지시 줄을 끼워 넣지 못하게
- 입력 제한(`GenerateBookRequest`): 키워드 4개·각 20자, 분위기 2개, 주인공 3명, 성격 3개, 조연 4명, 시놉시스 200자 — 프롬프트에 그대로 들어가므로 서버에서도 막는다
- 회원가입은 `provider`/`providerId` 를 받지 않는다(항상 local). 로그인·회원가입은 인증용 요청 한도(`ratelimit.auth-per-minute`)를 쓴다
- 유저 엔티티는 응답으로 그대로 내보내지 않는다 (비밀번호 해시 포함) — 계정 정보는 `MeResponse`, 공개 프로필은 `UserProfileResponse`
- **프롬프트 엔지니어링**: 문체별 규칙 / 타겟독자(성인) / CoT 집필 구상 단계 / 시놉시스·조연·다중 성격·다중 분위기 반영
- **문체** (`StoryPrompt.style`, `book.style`): `PLAIN`(기본)은 `PLAIN_PROSE_RULES` — 작은 사건, 필수 반전 없음, 짧고 평범한 대사, 감정은 사물과 사소한 행동으로, 설명 없는 결말. `LIVELY` 는 `PROSE_RULES` — 훅·반전·대사 중심(예전 방식). 첫 프롬프트의 역할·서사 구조·묘사 기법·구상·타겟 독자 줄과, 이어 쓰는 요청(`firstLength`·`middlePart`·`extraPart`·`lastPartPrompt`)·보강(`buildExpandPrompt`)이 문체에 따라 달라진다. 이어 쓰기는 앞 편의 문체(NULL 이면 LIVELY)
- **제목**: 장르별 예시 제목을 두지 않는다(모델이 예시를 흉내 낸다). 본문에 나온 사물·장소·말에서 가져오고 "무엇의 무엇" 꼴 금지. 감싼 괄호·따옴표는 `GeminiTextGenerator.cleanTitle` 이 뗀다. 제목은 응답 맨 앞에 쓰게 한다("본문을 다 쓴 뒤 지어라"라고 쓰면 나누어 쓸 때 제목을 마지막 응답 끝으로 미룬다) — 그래도 뒤에 붙어 오면 `splitMarkers` 가 떼어 제목으로 쓴다

---

## 레몬 시스템
- 유저당 레몬 보유량은 `user_lemons` 테이블에서 관리
- 날짜가 바뀐 뒤 첫 조회/사용 시 `MAX_DAILY = 2`개로 충전 (`lastChargeDate` 비교) — "날짜"는 서버 시간대가 아니라 `app.business-zone`(기본 Asia/Seoul) 기준 (`BusinessTime.today()`)
- 책 생성 시 레몬 1개 소모 (비관적 락 `findByUserIdWithLock`), 레몬 부족 시 `LEMON_INSUFFICIENT`
- 생성 실패 시 `refundLemon` 으로 1개 환불 (오늘 충전분일 때만, 최대치 초과 없음)
- `GET /api/users/me/lemon` — `{ lemonCount, usedToday, maxDaily, unlimited, bonusAvailable }` 반환
- **리뷰 보너스** (`LemonService.grantReviewBonus`): `ReviewService.createReview` 가 감상 10자 이상일 때 부른다. 하루 한 번 +1(`last_bonus_date`), 관리자 제외. 받은 날의 한도는 3(`MAX_DAILY + REVIEW_BONUS`) — 환불도 여기까지. 다음 날 충전 때 2개로 돌아간다(쌓이지 않음)

---

## 환경 변수

| 키 | 용도 | 주입 방법 |
|---|---|---|
| `DATABASE_URL` | MySQL JDBC URL | Railway 환경변수 |
| `DATABASE_USERNAME` | MySQL 사용자 | Railway 환경변수 |
| `DATABASE_PASSWORD` | MySQL 비밀번호 | Railway 환경변수 |
| `JWT_SECRET` | JWT 서명 키 (Base64) | Railway 환경변수 |
| `KAKAO_CLIENT_ID` | 카카오 REST API 키 | Railway 환경변수 |
| `KAKAO_CLIENT_SECRET` | 카카오 클라이언트 시크릿 | Railway 환경변수 |
| `GEMINI_API_KEY` | Google Gemini API 키 | Railway 환경변수 |
| `GEMINI_MODEL` | 본문 모델 ID (기본 `gemini-3.5-flash-lite`) | 선택 |
| `GEMINI_PARTS` / `GEMINI_LENGTH_BEFORE_ENDING` | 나누어 쓰는 횟수(기본 3, 1 = 한 번에) / 결말 전 최소 분량(기본 4000) | 선택 |
| `GEMINI_DAILY_LIMIT` | Gemini 요금제의 하루 호출 한도 — 넣으면 관리자 화면에 "오늘 남은 호출"을 보여 준다 (기본 0 = 쓴 양만). `ai.usage.gemini-daily-limit` | 선택 |
| `OPENAI_COST_PER_IMAGE_USD` / `OPENAI_CREDIT_USD` / `OPENAI_CREDIT_AS_OF` | 표지 한 장 값(기본 0.011) / Billing 화면의 크레딧 잔액 / 그 잔액을 확인한 날(`2026-12-28`) — 잔액과 날짜를 둘 다 넣으면 관리자 화면에 남은 크레딧을 보여 준다. 잔액을 충전하면 두 값을 새로 넣는다 | 선택 |
| `OPENAI_CREDIT_ALERT_USD` | 남은 크레딧 추정이 이 값 아래면 관리자에게 메일 (기본 0.5, 0 = 끔). `ai.usage.openai-credit-alert-usd` | 선택 |
| `OPENAI_API_KEY` | OpenAI API 키 (표지 이미지) | Railway 환경변수 |
| `OPENAI_IMAGE_MODEL` | 표지 이미지 모델 ID (기본 `gpt-image-2.5-sunburst`) — OpenAI 가 모델을 종료하면 이 값만 바꾸면 된다 | 선택 |
| `CLOUDINARY_CLOUD_NAME` | Cloudinary Cloud Name | Railway 환경변수 |
| `CLOUDINARY_API_KEY` | Cloudinary API Key | Railway 환경변수 |
| `CLOUDINARY_API_SECRET` | Cloudinary API Secret | Railway 환경변수 |
| `PORT` | 서버 포트 (기본 8080) | Railway 자동 주입 |
| `SPRING_PROFILES_ACTIVE` | 프로파일 (local/production) | Railway 환경변수 |
| `ADMIN_PASSWORD` | 관리자 계정 비밀번호 (12자 이상). 없으면 관리자 계정 미생성, 기존 계정이 기본값(admin1234)이면 이 값으로 교체 | Railway 환경변수 |
| `MAIL_API_KEY` / `MAIL_FROM` | 가입 인증번호 메일 (Brevo API 키 / 보내는 주소). 둘 다 있어야 이메일 인증이 켜진다 | Railway 환경변수 (선택) |
| `MAIL_API_URL` / `MAIL_FROM_NAME` | 메일 API 주소(기본 Brevo) / 보내는 이름(기본 Remon) | 선택 |
| `ALERT_EMAIL` | 운영 알림(생성·표지 실패가 몰릴 때)을 받을 주소 — 없으면 `MAIL_FROM` 으로 보낸다. 메일 설정이 없으면 알림도 꺼진다 | 선택 |
| `FRONTEND_BASE_URL` | 공유 미리보기가 가리키는 웹 주소 (기본 `https://remon-service.vercel.app`) | 선택 |
| `SWAGGER_ENABLED` | `true` 면 운영에서도 Swagger UI·API 문서를 연다 (기본 닫힘) | 선택 |
| `ADMIN_EMAIL` | 관리자 이메일 (기본 `admin@remon.com`) | 선택 |
| `DEMO_ENABLED` / `DEMO_SESSION_MINUTES` | 체험 계정 켜기(기본 true) / 체험 토큰 유효 시간(기본 120분) — `demo.enabled`, `demo.session-minutes` | 선택 |

로컬 개발: `docker-compose.yml` + `.env` 파일 사용 (`application-local.properties`로 로컬 DB 설정 분리)

선택 설정 (application.properties 기본값 있음): `book.generation.stale-after-minutes`(15), `book.generation.recovery-interval-ms`(300000), `ratelimit.trusted-proxy-hops`(1 — X-Forwarded-For 에서 신뢰할 프록시 수), `app.business-zone`(Asia/Seoul), `book.view.dedupe-hours`(24), `oauth.code-cleanup-interval-ms`(600000), `ratelimit.auth-per-minute`(10), `ratelimit.general-per-minute`(60) — dev 프로파일은 600/6000

---

## 로컬 실행 방법

### dev 프로파일 (권장 — Docker·MySQL·Redis·API 키 불필요)
```powershell
.\run-dev.ps1     # gradlew bootRun --args='--spring.profiles.active=dev'
```
- 설정: `application-dev.properties` — H2 파일 DB(`.localdb/`, MySQL 모드, Flyway 끔 + `ddl-auto=update`), `spring.cache.type=simple`, `cors.allowed-origins` 에 localhost 추가
- `DevAiConfig`: `gemini.api-key` / `openai.api-key` 가 비어 있으면 가짜 본문 생성기·표지 생략 빈을 `@Primary` 로 등록 (키를 넣으면 실제 생성기 사용)
- H2 는 `developmentOnly` 의존성이라 배포 JAR 에는 포함되지 않는다
- 스키마 변경은 여전히 Flyway SQL 로 작성해야 한다 (dev 는 엔티티 기준 자동 생성이라 SQL 을 검증하지 않음 → MySQL 검증은 Docker 방식 사용)

### Docker Compose (MySQL)

```bash
# 1. JAR 빌드 (루트에서)
cd backend && ./gradlew bootJar -x test && cd ..

# 2. Docker Compose로 MySQL + 백엔드 실행
docker compose up

# 헬스체크
curl http://localhost:8080/actuator/health
```

`.env` 파일 필요 항목:
```
MYSQL_ROOT_PASSWORD=...
MYSQL_DATABASE=remon
MYSQL_USER=remon
MYSQL_PASSWORD=...
JWT_SECRET=...
KAKAO_CLIENT_ID=...
KAKAO_CLIENT_SECRET=...
GEMINI_API_KEY=...
OPENAI_API_KEY=...
CLOUDINARY_CLOUD_NAME=...
CLOUDINARY_API_KEY=...
CLOUDINARY_API_SECRET=...
```

---

## 관측 (Actuator)

- `GET /actuator/health` 는 공개, 그 외 Actuator(`/actuator/metrics/**`)는 **ADMIN 전용**
- 책 생성 지표 (Micrometer):
  - `remon.book.generation` (counter, tag `result` = success / failed / rejected)
  - `remon.book.generation.text` (timer — Gemini 본문 생성 시간)
  - `remon.book.generation.cover` (timer, tag `result` = success / failed — 표지 생성+업로드 시간)
- 운영 알림 (`alert/OpsAlertService`): `BookGenerationTask`(생성 실패·큐 거절·표지 실패)와 `StaleGenerationRecoveryJob`(멈춘 작업)이 `record(kind, 내용)` 을 부른다. `alert.window-minutes`(30) 동안 `alert.threshold`(3)건이면 메일 한 통, 같은 종류는 `alert.cooldown-minutes`(60) 동안 다시 보내지 않는다. 예외를 던지지 않는다. `AiUsageService` 가 부르는 `AI_QUOTA`(429 — 6시간)·`LOW_CREDIT`(하루)·`GEMINI_LIMIT_NEAR`(하루 한도의 90% — 12시간)는 한 건만 있어도 바로 보내고 괄호 안의 시간 동안 다시 보내지 않는다. dev 는 표지를 만들지 않아 표지 실패로 세지만 받는 주소가 없어 아무 일도 없다
- 예: `GET /actuator/metrics/remon.book.generation?tag=result:failed`

---

## 테스트

```bash
./gradlew build          # 컴파일 + 테스트 + JaCoCo 리포트
./gradlew test           # 테스트만
```
- 테스트 설정: `src/test/resources/application.properties` — H2 인메모리(MySQL 모드), Flyway 끄고 `ddl-auto=create-drop`, Redis 대신 `spring.cache.type=none`, 외부 API 키는 더미
- 커버리지 리포트: `build/reports/jacoco/test/html/index.html`
- 리포지토리 쿼리는 `@DataJpaTest` + `@AutoConfigureTestDatabase(replace = NONE)` 로 H2 에서 검증
- `GeminiApiTest` 는 `GEMINI_API_KEY` 환경변수가 있을 때만 실제 호출하는 수동 테스트

---

## 트러블슈팅 이력

| 문제 | 원인 | 해결 |
|------|------|------|
| 표지 이미지 항상 null | gpt-image-1은 `url` 대신 `b64_json` 반환 — 코드는 `url` 필드만 읽음 | `data.get("b64_json")` 우선 처리, `Base64.getDecoder().decode()` 로 직접 변환 |
| 표지 이미지 `coverImageUrl` DB 미저장 | `Book` 엔티티에 `coverImageUrl` 필드 누락 + `BookResponse` DTO에도 미포함 | 엔티티·DTO 양쪽에 필드 추가 |
| gpt-image-1 `400 Bad Request` | 구 DALL-E 파라미터(`style`, `response_format`) 그대로 전달 | gpt-image-1 스펙에 맞게 파라미터 정리 (size, quality, n만) |
| Gemini 간헐적 500/503 | Google 측 일시 과부하 | maxAttempts=3, 3초 대기 재시도 로직 추가 |
| Railway OOM 재시작 | Spring Boot 기본 힙이 Railway 512MB 제한 초과 | `-Xms128m -Xmx400m` JVM 옵션 추가 |
| 카카오 로그인 500 오류 | `deleteByEmail` 후 flush 없이 save 시 같은 트랜잭션에서 duplicate key | `deleteByEmail()` 직후 `entityManager.flush()` 추가 |
| Gemini JSON parse error 빈발 | 소설 본문의 따옴표·쉼표·줄바꿈이 JSON 파싱 오류 유발 | JSON 대신 `[TITLE]`/`[CONTENT]` 구분자 방식으로 변경 |
| Railway nixpacks JAVA_HOME 미설정 | Railway 기본 빌드 시 JDK가 PATH 없어 Gradle 실패 | `nixpacks.toml`에 `nixPkgs = ["jdk17_headless"]` 추가 |
| 표지 일괄 생성 curl 타임아웃 | 책 수 × OpenAI API 호출(30~60초)이 Railway HTTP 타임아웃 초과 | 컨트롤러는 즉시 202 반환, 실제 처리는 `@Async` 백그라운드 실행으로 분리 |
| `findDoneBooksWithoutCover` 결과 0건 | JPQL `b.status = 'DONE'` 문자열 리터럴 — Hibernate enum 비교에서 결과 없음 | `@Query` + `@Param("status") BookStatus status` 명시적 파라미터 바인딩으로 교체 |
| `BOOK_GENERATED` 알림 저장 시 `Data truncated for column 'type'` | `notifications.type` 컬럼 길이가 `BOOK_GENERATED`(14자)보다 짧게 생성됨 | `@Column(nullable = false, length = 20)` 명시 → DDL-auto=update로 컬럼 자동 확장 |
| OpenAI API `429 / insufficient_quota` | OpenAI 계정 크레딧 소진 (billing limit 초과) — gpt-image-1 표지 생성 전체 실패 | `ImagenService` 예외 `catch`로 표지 실패해도 책은 DONE 유지됨. 크레딧 충전 또는 `ImagenService` 비활성화로 대응 |
| 표지가 전부 생성되지 않음 (2026-12) | OpenAI 가 `gpt-image-1` 을 2026-10-23 종료 → `400 The model 'gpt-image-1' does not exist` (모델명이 코드에 하드코딩) | 모델을 `openai.image.model` 설정으로 분리, 기본값 `gpt-image-2.5-sunburst` (공식 deprecations 문서의 대체 모델) |
| 평점순/조회수순 커서 페이지네이션 | 커서가 `b.id < :cursor` 조건 기반이라 ID 외 정렬 기준과 혼용 시 중복/누락 발생 | `sort=rating`·`sort=views` 는 커서를 "지금까지 받은 개수"로 써서 쪽 단위로 조회(쪽마다 5분 캐시) — 불러오는 사이 순위가 바뀌어 생기는 중복은 프론트에서 id 로 제거 |
| 회원 탈퇴 500 (2026-12) | 리뷰·팔로우가 있는 계정은 `reviews`·`follows` 외래 키 때문에 `delete from user` 가 거부됨 (새 표를 만들 때마다 탈퇴 정리를 빠뜨리기 쉽다) | `AccountDeletionService` 로 모아 순서대로 삭제 — **user 를 가리키는 표를 새로 만들면 여기에 정리 코드를 추가**하고 `AccountDeletionServiceTest` 로 확인 |
| 남의 비공개 책에 리뷰·서재·신고가 됨 (2026-12) | 상세 조회만 비공개를 확인하고, 책 id 를 받는 다른 API 는 확인하지 않았다 | `Book.isReadableBy` 로 통일, `OwnershipAccessTest` 로 고정 |
| 카카오 OAuth 토큰이 URL에 노출 | redirect URL에 `accessToken`·`refreshToken` 쿼리 파라미터로 전달 → 브라우저 히스토리·서버 로그에 토큰 노출 | 단기 UUID 코드(30초 유효) 발급 후 URL에는 `code`만 포함 → 프론트가 `POST /api/auth/code-exchange`로 토큰 교환 |

---

## 앞으로 할 작업
- [ ] CD (자동 배포) — CI 는 구축됨
- [ ] Elasticsearch 도입 (키워드 검색 고도화)
- [ ] 광고 보고 레몬 추가 획득 API
- [ ] 컨트롤러 계층 테스트 보강 (Follow/Review/Library/Notification 컨트롤러 — 서비스 계층은 완료)
- [ ] Oracle Cloud 이전 검토 (Railway 메모리 제한 대응)
- [ ] 앱 EAS Build 배포를 위한 카카오 OAuth 앱 도메인 추가
- [ ] Python 분석 스크립트 (생성된 책 장르·분위기 분포, 사용자 활동 통계)

---

## 코드 수정 원칙
1. 파일을 먼저 Read한 뒤 수정한다. 읽지 않은 파일은 수정하지 않는다.
2. 요청된 범위 외 코드(리팩터링, 주석, 타입 힌트 추가 등)는 변경하지 않는다.
3. 신규 파일은 꼭 필요할 때만 생성한다.
4. 보안 취약점(SQL Injection, XSS, 하드코딩된 시크릿 등)을 도입하지 않는다.

---

## Git / 커밋 규칙
- 사용자가 명시적으로 요청할 때만 커밋한다.
- 커밋 메시지: `feat:` / `fix:` / `refactor:` / `test:` / `docs:` / `style:`
