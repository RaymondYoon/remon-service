# 🍋 Remon — AI 단편소설 생성 서비스

![Java](https://img.shields.io/badge/Java_17-ED8B00?style=flat&logo=openjdk&logoColor=white)
![Spring Boot](https://img.shields.io/badge/Spring_Boot_3.5-6DB33F?style=flat&logo=springboot&logoColor=white)
![React](https://img.shields.io/badge/React_19-61DAFB?style=flat&logo=react&logoColor=black)
![Expo](https://img.shields.io/badge/Expo_SDK_54-000020?style=flat&logo=expo&logoColor=white)
![MySQL](https://img.shields.io/badge/MySQL_8-4479A1?style=flat&logo=mysql&logoColor=white)
![Redis](https://img.shields.io/badge/Redis-DC382D?style=flat&logo=redis&logoColor=white)
![Railway](https://img.shields.io/badge/Railway-0B0D0E?style=flat&logo=railway&logoColor=white)
![Vercel](https://img.shields.io/badge/Vercel-000000?style=flat&logo=vercel&logoColor=white)

> 키워드 몇 개와 취향을 고르면 AI가 6,000자 단편소설과 표지를 만들어 주고 — 그 소설이 **써지는 과정을 실시간으로** 보여준 뒤 — 책처럼 넘겨 읽고, 다른 사람이 **다음 이야기를 이어 쓸 수 있는** 웹 + 모바일 서비스

| | |
|---|---|
| 서비스 | https://remon-service.vercel.app |
| API 문서 (Swagger) | 운영은 닫혀 있음 — 로컬 dev 프로파일에서 `http://localhost:8080/swagger-ui.html` |
| 헬스체크 | https://remon-service-production.up.railway.app/actuator/health |

![홈 화면](docs/screenshots/web-home.png)

| 만들기 — 아이디어 뽑기 | 책 상세 | 책 읽기 |
|---|---|---|
| ![만들기 화면](docs/screenshots/web-generate.png) | ![책 상세](docs/screenshots/web-detail.png) | ![책 읽기](docs/screenshots/web-read.png) |

| 모바일 웹 | 앱 — 써지는 과정 | 앱 — 프로필 캐릭터 |
|---|---|---|
| ![모바일 웹](docs/screenshots/web-mobile.png) | ![앱 집필 화면](docs/screenshots/app-writing.png) | ![앱 마이페이지](docs/screenshots/app-mypage.png) |

| 시리즈 모아 보기 | 문장 카드 | 가입 없이 둘러보기 |
|---|---|---|
| ![시리즈 모아 보기](docs/screenshots/web-series.png) | ![문장 카드](docs/screenshots/web-quote.png) | ![로그인 — 체험 계정](docs/screenshots/web-login.png) |

> 가입하지 않아도 로그인 화면의 **가입 없이 둘러보기**로 서재·피드·마이페이지까지 볼 수 있다 (체험 계정 — 둘러보기와 내 서재만 되고 책 만들기·리뷰 등은 막혀 있다).

---

## 무엇을 하는 서비스인가

1. **고른다** — 키워드(최대 4개), 장르 9종, 분위기 10종(최대 2), 결말, 주인공 이름(최대 3명)·성격(17종 중 최대 3), 서술 시점, 한 줄 시놉시스, 조연(최대 4명). 떠오르는 게 없으면 "아이디어 뽑기"가 준비된 설정으로 채워 준다
2. **지켜본다** — Google Gemini 가 쓰는 본문이 **실시간으로 화면에 흘러나온다**(SSE). 다른 페이지로 가도 생성은 계속되고, 진행 상황은 작은 토스트로 따라다닌다
3. **받는다** — 본문이 끝나면 OpenAI 이미지 모델이 지브리풍 표지를 그린다. 완성되면 알림이 온다
4. **읽는다** — 웹은 책장을 넘기는 뷰어(react-pageflip), 앱은 스와이프 뷰어. 읽던 페이지는 저장되고, 다 읽으면 다음에 읽을 책을 추천한다
5. **잇는다** — 완성된 공개 책이면 작가가 아니어도 "다음 이야기"를 이어 써서 시리즈를 만든다
6. **나눈다** — 서재, 별점·리뷰, 좋아요, 팔로우, 팔로잉 피드, 알림, 이번 주 인기 책

책 생성에는 **레몬**이 든다. 레몬은 하루 2개(한국 시간 자정 기준) 충전되고 생성 1회에 1개를 쓰며, 생성이 실패하면 자동으로 환불된다. 다른 사람의 책에 감상을 10자 이상 남기면 그날 쓸 레몬을 하나 더 받는다(하루 한 번).

---

## 기술 스택

| 영역 | 기술 |
|------|------|
| Backend | Java 17, Spring Boot 3.5, Spring Security + JWT, Spring Data JPA, Flyway, Redis 캐시, Bucket4j, Micrometer, SseEmitter, Brevo(인증번호·알림 메일) |
| AI | Google Gemini `gemini-3.5-flash-lite`(본문, 스트리밍), OpenAI `gpt-image-2.5-sunburst`(표지, 설정으로 교체 가능), Cloudinary(이미지 CDN) |
| Web | React 19, react-router-dom v7, axios, react-pageflip, fetch 스트림(SSE), CSS 변수(다크/라이트), 홈 화면 설치(PWA manifest) |
| App | React Native 0.81 (Expo SDK 54), React Navigation v7, gesture-handler, AsyncStorage |
| Infra | Railway(백엔드·MySQL·Redis), Vercel(웹), Docker Compose / H2 dev 프로파일(로컬), GitHub Actions(CI) |
| Test | JUnit 5 + Mockito + H2 (240개), JaCoCo, Jest (52개) |

---

## 아키텍처

```
  Web (Vercel, React 19)          App (Expo, React Native)
            │                              │
            └──────────── HTTPS ───────────┘
                           │      ▲
                     REST  │      │ SSE (생성 중 본문 조각)
              ┌────────────▼──────┴──────┐
              │   Spring Boot (Railway)  │
              │  RateLimit → JWT → API   │
              │  책 생성 전용 스레드풀    │
              │  GenerationProgressHub   │
              └──┬──────┬────────┬───────┘
                 │      │        │
             MySQL    Redis    외부 API
            (Flyway)  (정렬     ├─ Gemini 3.5 Flash-Lite  (본문, streamGenerateContent)
                      캐시)     ├─ OpenAI Images     (표지)
                               ├─ Cloudinary        (표지 저장·CDN)
                               ├─ Kakao OAuth       (로그인)
                               └─ Brevo             (인증번호·오류 알림 메일)
```

### 책 생성 파이프라인

```
POST /api/books/generate
   │  레몬 차감(비관적 락) + Book 저장(PENDING)   ── 한 트랜잭션
   ▼
202 Accepted { id }  ← 클라이언트: GET /api/books/{id}/stream (SSE, 화면 표시용)
   │                                + GET /api/books/{id}/status 2초 폴링 (완료 판정 기준)
   │  트랜잭션 커밋 후(AFTER_COMMIT) 생성 스레드풀에 등록
   ▼
PENDING ─► GENERATING
             │  ① Gemini 스트리밍 — 장면 1~3 / 4~5 / 6~7 세 번에 나눠 쓰고 이어 붙임
             │     조각마다 [TITLE]/[CONTENT] 해석 → SSE 로 전달
             │  ② 그래도 4,500자 미만이면 줄거리·결말 유지한 채 보강해 한 번 다시 쓰기
             │  ③ 본문 저장 → 표지 생성 → Cloudinary 업로드 (표지가 실패해도 책은 완성)
             ▼
           DONE ─► 생성 완료 알림 (+ 팔로워에게 새 책 알림, 앞 편 작가에게 이어 쓰기 알림)

  예외 · 큐 포화 · 15분 넘게 멈춤 ─► FAILED + 레몬 환불(정확히 1회)
  실패가 30분에 3건 쌓이면 ─► 관리자에게 알림 메일
```

---

## 구현하면서 풀었던 문제

### 1. 생성 중 서버가 죽어도 레몬과 상태가 꼬이지 않게

- **문제**: 생성은 수십 초가 걸린다. 그 사이 배포·재시작·API 오류가 나면 책이 "생성 중"에 영원히 멈추고 레몬만 사라졌다. 또 트랜잭션이 커밋되기 전에 비동기 스레드가 먼저 돌면 아직 보이지 않는 행을 갱신하는 경쟁이 있었다.
- **해결**
  - 생성 작업은 책 저장 트랜잭션이 **커밋된 뒤에만** 시작한다 (`@TransactionalEventListener(AFTER_COMMIT)`).
  - 모든 상태 변경을 **조건부 UPDATE**(`WHERE status IN (...)`)로 바꿔, 이미 실패 처리됐거나 삭제된 책을 뒤늦게 끝난 작업이 되살리지 못하게 했다.
  - 실패 처리는 한 곳(`BookGenerationFailureService`)에 모으고 `lemon_refunded` 플래그의 조건부 UPDATE 로 **환불이 정확히 한 번만** 일어나게 했다.
  - 15분 넘게 멈춘 작업은 스케줄러가 찾아 실패 처리 + 환불한다.
- 관련 글: [비관적 락으로 레몬 중복 차감·중복 환불 방지](docs/remon-pessimistic-lock.md)

### 2. 소설이 써지는 과정을 실시간으로 (SSE)

- **문제**: 생성에 10~60초가 걸리는 동안 사용자는 진행 바만 봐야 했다.
- **해결**
  - Gemini `streamGenerateContent?alt=sse` 로 받은 조각을 `StoryStreamParser` 가 해석한다. 조각 경계는 `[CONT` / `ENT]` 처럼 구분자 한가운데에도 올 수 있어서, `[CONTENT]` 가 완전히 도착하기 전까지는 모아 두었다가 그 뒤부터 본문만 흘려보낸다. 모델의 사고(thought) 파트는 제외한다.
  - `GenerationProgressHub` 가 책별로 지금까지의 제목·본문을 메모리에 쌓고 `SseEmitter` 구독자들에게 전달한다. 중간에 접속하거나 새로고침해도 `snapshot` 으로 지금까지 쓴 내용부터 이어 받는다. 15초마다 keep-alive 를 보내 프록시가 연결을 끊지 않게 한다.
  - 브라우저 `EventSource` 는 `Authorization` 헤더를 못 보내서, 웹은 `fetch` + `ReadableStream` 으로 직접 SSE 를 파싱한다 (`utils/sseParser.js`).
  - 스트림은 **표시용**이다. 완료/실패 판정은 여전히 DB 상태 폴링이 기준이라 스트림이 끊겨도 책은 정상 완성된다. 스트리밍 호출이 실패하면 `reset` 후 일반 호출로 대체한다.
  - Spring Security 가 SSE 의 비동기(ASYNC) 디스패치를 다시 인가하다 응답이 끊기는 문제는 `dispatcherTypeMatchers(ASYNC).permitAll()` 로 해결했다.

### 3. LLM 이 분량을 지키지 않는다

- **문제**: 프롬프트에 "반드시 5,500~6,500자, 절대 3,000자 이하 금지"라고 써도 Gemini 는 3,000자대에서 이야기를 끝냈다. 모델은 글자 수를 잘 세지 못한다.
- **해결**
  - 글자 수 대신 **구조**로 지시한다 — "7개 장면, 장면마다 문단 3~4개(약 800~900자), 7번째 장면 전에는 결말 금지".
  - 한 번에 다 쓰게 하면 뒤로 갈수록 서둘러 끝내서, 장면 1~3 / 4~5 / 6~7 **세 번에 나눠 쓰게 하고 이어 붙인다**. 앞부분을 다음 요청에 넣어 줘 흐름이 끊기지 않는다.
  - 그래도 4,500자 미만이면, 이미 결말이 있는 이야기라 "이어쓰기"가 아니라 **줄거리·인물·결말을 유지한 채 보강해 다시 쓰기**를 한 번 요청한다. 화면에는 "이야기를 더 풍성하게 다듬고 있어요"가 뜨고 보강본이 다시 흘러나온다.
  - 보강 결과가 출력 한도로 잘렸거나(`finishReason != STOP`) 원문보다 길지 않으면 원문을 쓴다. 보강 실패가 책 생성 실패로 번지지 않는다.

### 4. LLM 응답을 안정적으로 파싱하기

- **문제**: JSON 으로 응답을 받으면 소설 본문의 따옴표·줄바꿈 때문에 파싱이 자주 깨졌다.
- **해결**: JSON 대신 `[TITLE]` / `[CONTENT]` 구분자 형식으로 받고, 구분자가 없을 때는 첫 줄을 제목으로 쓰는 fallback 을 뒀다. 500·503 은 간격을 두고 최대 3회 재시도한다.

### 5. 화면 크기에 맞는 책 페이지 분할

- **문제**: 글자 수로 페이지를 자르면 폰트·화면 크기에 따라 넘치거나 반쯤 빈 페이지가 생긴다.
- **해결**: 숨김 DOM 에 문단을 하나씩 넣어 보며 **실제 렌더 높이**로 페이지를 나눈다. 문단이 경계에 걸리면 문장 단위로 쪼개 남은 공간을 채우고, 한 페이지보다 긴 문단은 이진 탐색으로 자른다. 창 크기가 바뀌면 다시 나누되 읽던 위치는 진행률 기준으로 유지한다 (`usePagination`, `paginateContent`).

### 6. 토큰 만료를 사용자가 모르게

- Access Token 15분 / Refresh Token 7일. 401 이 오면 클라이언트가 재발급 후 원래 요청을 다시 보낸다.
- 동시에 여러 요청이 401 을 받아도 **재발급은 한 번만** 수행하고 나머지는 그 결과를 기다린다 (웹·앱 공통).
- 카카오 로그인은 토큰을 URL 에 싣지 않는다. 30초짜리 단기 코드만 전달하고 클라이언트가 코드를 토큰으로 교환한다.
- 그래서 "401 = 로그인 만료" 라는 약속이 중요하다. 처리되지 않은 예외가 Spring 의 `/error` 로 포워드될 때 그 디스패치까지 인증을 요구해, 잘못된 JSON 같은 400 이 401 로 바뀌어 사용자가 로그아웃되던 버그가 있었다 → ERROR 디스패치 허용 + JSON 오류 전용 400 핸들러.

### 7. 무거운 정렬 쿼리와 조회수

- 평점순·조회수순 목록은 상관 서브쿼리가 들어가는 무거운 쿼리라 Redis 에 5분 캐시한다. 새 책이 완성되거나 삭제되면 캐시를 비운다.
- 조회수는 같은 사용자(비로그인은 IP)가 같은 책을 다시 열어도 **24시간에 한 번만** 집계해, 새로고침으로 순위를 올릴 수 없게 했다.

### 8. 운영에서 배운 것들

| 문제 | 원인 | 해결 |
|------|------|------|
| Railway 컨테이너가 OOM 으로 반복 재시작 | 기본 JVM 힙이 512MB 제한 초과 | `-Xms128m -Xmx400m` |
| 레몬이 한국 시간 오전 9시에 충전됨 | 서버 시간대(UTC)의 날짜로 "하루"를 계산 | 서비스 시간대(Asia/Seoul) 기준 날짜로 계산 (`BusinessTime`) |
| 어느 날부터 표지가 전부 안 그려짐 | OpenAI 가 `gpt-image-1` 을 2026-10-23 종료 (`The model 'gpt-image-1' does not exist`) — 모델명이 코드에 고정 | 모델을 설정(`OPENAI_IMAGE_MODEL`)으로 분리, 대체 모델로 교체. 다음 종료 때는 환경변수만 바꾸면 된다 |
| 표지가 항상 비어 있음 | 이미지 API 가 URL 이 아니라 `b64_json` 을 반환 | Base64 디코딩 후 Cloudinary 업로드 |
| 표지 생성 타임아웃 | 세로 이미지 생성이 60초를 넘김 | 읽기 타임아웃 180초, 품질 `medium` |
| 데스크톱에서 홈 목록이 12권에서 멈춤 | 첫 페이지 뒤에도 바닥 감지 요소가 계속 화면 안에 있어 IntersectionObserver 가 다시 울리지 않음 | 로딩이 끝날 때마다 observer 를 다시 붙여 현재 교차 상태로 이어서 불러옴 |
| 관리자가 책을 등록하면 홈 목록 전체가 500 | 작가 없는 책에서 `Map.of().get(null)` → NPE | null 체크 + 회귀 테스트 |
| Rate Limit 메모리가 계속 증가 | IP 별 버킷을 비우지 않는 Map | 만료되는 Caffeine 캐시로 교체, `X-Forwarded-For` 위조 차단 |
| `ddl-auto=update` 로 스키마가 임의 변경될 위험 | Hibernate 가 운영 DB 에 DDL 실행 | Flyway 마이그레이션 + `ddl-auto=validate` |

더 많은 이력은 [`CHANGELOG.md`](CHANGELOG.md) 와 [`backend/CLAUDE.md`](backend/CLAUDE.md) 의 트러블슈팅 표에 있다.

---

## 주요 기능

| 영역 | 내용 |
|------|------|
| 책 생성 | 옵션 선택 → 비동기 생성, **실시간 집필 화면**(SSE), "간략히 보기"로 접고 다른 책 둘러보기(토스트가 진행 표시), 분량 보정, 완료 알림, 실패 시 레몬 환불 · "아이디어 뽑기"(준비된 이야기 씨앗 27개, AI 호출 없음) · 입력 임시 저장 |
| 이어 쓰기 | 완성된 공개 책의 다음 편을 누구나 쓸 수 있다 · 책 상세의 "시리즈 · N편째 이야기", "이어지는 이야기" · 읽기 화면 마지막 쪽의 "다음 편 읽기" · **시리즈 모아 보기**(모든 편을 편수별로, 갈래 표시, 이어서 읽기) |
| 내 책 | 제목·본문 고치기, 공개/나만 보기, 표지 다시 만들기(레몬 1개) · 조회수·좋아요·리뷰 합계와 **완독률** |
| 표지 | AI 표지(지브리풍) · 표지가 없으면 장르별 색과 제목으로 만든 기본 표지 · 관리자 일괄 생성 |
| 읽기 | 웹: 2쪽 펼침(모바일 1쪽), 방향키, 글자 크기, 다크/라이트 테마 · 앱: 스와이프 뷰어 · 공통: 마지막 페이지 저장, 홈의 "읽던 책 이어서 읽기" |
| 서재 | 저장됨 / 읽는 중 / 완독 / 좋아요 탭, 읽기 시작하면 자동 등록, 홈에서 읽은 책 ✓ 표시 |
| 탐색 | 최신·평점·조회수·좋아요순 무한 스크롤, 제목·작가·장르·키워드 검색, 장르 필터, **이번 주 인기 책**(최근 7일 조회수·좋아요·리뷰), **다음 책 추천**(같은 작가·같은 장르 3권) |
| 소셜 | 작가 프로필, 팔로우, 팔로잉 피드, 별점·리뷰(책당 1개)와 **작가의 답글**, 좋아요, 알림 7종(리뷰·팔로우·좋아요·생성 완료·이어 쓰기·팔로우한 작가의 새 책·리뷰 답글), 공유 미리보기(메신저에 제목·표지), **문장 카드**(읽다가 고른 문장을 표지·제목과 함께 그림으로 저장·공유) |
| 안전 | 책·리뷰 신고(3건 쌓인 책은 관리자 확인 전까지 목록에서 가림), 작가 숨기기, 내 신고·숨김 관리 화면 |
| 계정 | 이메일 가입(메일 인증번호) + 카카오 로그인, 비밀번호 찾기, 닉네임 변경(주 2회), 프로필 캐릭터 11종, 회원 탈퇴 |
| 레몬 | 하루 2개 충전, 생성·표지 다시 만들기에 1개, 실패 시 환불, 리뷰 보너스 +1(하루 한 번) |
| 관리자 | 현황(가입자·책·생성 실패·신고), 가입자 목록·계정 정지(정지된 계정의 책은 목록에서 빠짐), 신고 처리, 관리자가 한 일 기록 |
| 보안·운영 | IP 기준 Rate Limit, 로그인 잠금, 로그아웃·비밀번호 변경 시 발급된 토큰 즉시 끊기, 보안 헤더(CSP·HSTS), 남의 비공개 책 접근 차단 테스트, 로그 내 개인정보 마스킹, 생성 지표(Micrometer), 생성·표지 실패가 몰리면 관리자에게 메일 |

> 앱은 웹의 핵심 흐름(탐색 · 생성과 실시간 집필 화면 · 이어 쓰기 · 읽기 · 서재 · 리뷰 · 작가 프로필 · 프로필 캐릭터)을 지원한다. 좋아요·신고·추천·내 책 고치기·팔로우·알림·카카오 로그인 등 그 뒤에 추가된 기능은 아직 웹에만 있다. 웹은 "앱으로 설치" 버튼으로 홈 화면에 깔아 앱처럼 쓸 수 있다.

---

## 프로젝트 구조

```
remon-service/
├── backend/                 Spring Boot API
│   └── src/main/java/com/remon/
│       ├── book/            책 조회·생성·수정·추천
│       │   ├── ai/          Gemini(본문·스트리밍·분량 보정), OpenAI(표지), 스트림 파서
│       │   └── service/     생성 파이프라인, 실패·환불, 멈춘 작업 복구, SSE 진행 허브
│       ├── lemon/           레몬 충전·차감·환불·리뷰 보너스
│       ├── library/         서재, 독서 상태
│       ├── review/ like/ follow/ notification/ share/
│       ├── trending/        이번 주 인기 책 (하루 단위 조회수)
│       ├── report/ block/   신고, 작가 숨기기
│       ├── user/            가입·로그인·카카오 OAuth·토큰·메일 인증·탈퇴
│       ├── admin/ alert/    관리자 화면 API, 서버 오류 알림 메일
│       ├── security/ ratelimit/ config/ exception/ logging/
│       └── resources/db/migration/   Flyway V1~V17
├── frontend/                React 19 웹
│   └── src/  api/ · components/ · context/ · hooks/ · pages/ · styles/ · utils/
├── app/                     React Native (Expo) 앱
│   └── src/  api/ · components/ · constants/ · context/ · hooks/ · navigation/ · screens/ · utils/
├── docs/                    기술 글, 스크린샷
├── .github/workflows/ci.yml 백엔드 테스트 + 커버리지, 웹 테스트 + 빌드
└── docker-compose.yml       로컬 MySQL + 백엔드
```

각 폴더의 `CLAUDE.md` 에 구조·API 목록·규칙이 정리돼 있다
([backend](backend/CLAUDE.md) · [frontend](frontend/CLAUDE.md) · [app](app/CLAUDE.md)).

---

## 로컬 실행

두 가지 방법이 있다. **Docker 없이 바로 띄우는 dev 프로파일**이 가장 간단하다.

### A. dev 프로파일 (Docker·MySQL·Redis·API 키 불필요)

**필요한 것**: JDK 17, Node.js 18+

```powershell
# 1) 백엔드 — http://localhost:8080
cd backend
.\run-dev.ps1                 # = gradlew bootRun --args='--spring.profiles.active=dev'

# 2) 웹 — http://localhost:3000 (새 터미널)
cd frontend
npm install
npm start
```

- DB 는 H2 파일(`backend/.localdb/`)이라 재시작해도 데이터가 남는다. 폴더를 지우면 초기화된다.
- `GEMINI_API_KEY` / `OPENAI_API_KEY` 가 없으면 **가짜 생성기**가 6,000자 본문을 실시간 스트리밍으로 만들어 준다 (비용 없음, 표지는 기본 표지). 실제 생성을 보려면 실행 전에 환경변수로 키를 넣는다.
- 관리자 계정: `admin@remon.com` / `local-admin-1234` (로컬 전용)
- 카카오 로그인은 키가 있을 때만 동작한다 — 로컬에서는 이메일 가입을 쓴다.
- Rate Limit 이 넉넉하게 풀려 있어 화면을 빠르게 오가도 429 가 나지 않는다.
- 웹이 다른 API 를 보게 하려면 `frontend/.env.development` 의 `REACT_APP_API_URL` 을 바꾼다 (기본값 `http://localhost:8080`).

### B. Docker Compose (MySQL 로 운영과 같은 스키마 검증)

**필요한 것**: JDK 17, Docker, Node.js 18+

#### 1. 환경변수

루트의 `.env.example` 을 `.env` 로 복사해 값을 채운다.

| 변수 | 용도 |
|------|------|
| `MYSQL_*` | 로컬 MySQL 계정 |
| `JWT_SECRET` | JWT 서명 키 (Base64, 256비트 이상) |
| `GEMINI_API_KEY` | 본문 생성 |
| `OPENAI_API_KEY`, `CLOUDINARY_*` | 표지 생성·저장 (없어도 책은 생성되고 기본 표지가 쓰인다) |
| `OPENAI_IMAGE_MODEL` | 표지 모델 (선택, 기본 `gpt-image-2.5-sunburst`) |
| `KAKAO_CLIENT_ID`, `KAKAO_CLIENT_SECRET` | 카카오 로그인 |
| `ADMIN_PASSWORD` | 관리자 계정 비밀번호 (12자 이상). 비워 두면 관리자 계정을 만들지 않는다 |
| `MAIL_API_KEY`, `MAIL_FROM` | 가입 인증번호·비밀번호 찾기 메일 (Brevo, 선택 — 없으면 인증번호 없이 가입) |
| `ALERT_EMAIL` | 서버 오류 알림을 받을 주소 (선택, 없으면 `MAIL_FROM`) |

#### 2. 백엔드

```bash
cd backend && ./gradlew bootJar -x test && cd ..
docker compose up
```

- API: http://localhost:8080 · Swagger: http://localhost:8080/swagger-ui.html

### 웹 (Docker 백엔드에 붙일 때도 동일)

```bash
cd frontend
npm install
npm start                 # http://localhost:3000
```

### 앱

```bash
cd app
npm install
npx expo start            # Expo Go 로 QR 스캔 (실기기에서 연결이 안 되면 --tunnel)
```

API 주소는 `app/.env` 의 `EXPO_PUBLIC_API_URL` 로 바꾼다 (없으면 운영 서버, `app/.env.example` 참고).
로컬 백엔드에 붙이려면 실기기에서는 `http://<PC의 LAN IP>:8080`, 안드로이드 에뮬레이터에서는 `http://10.0.2.2:8080` 을 넣는다.

---

## 테스트

```bash
cd backend  && ./gradlew test                    # JUnit 240개 (H2, 외부 API 불필요) + JaCoCo 리포트
cd frontend && npm test -- --watchAll=false      # Jest 52개 (인증 유틸, 페이지 분할, SSE 파서, 이야기 씨앗, 문장 카드, 소리로 듣기, 리뷰·시리즈 컴포넌트)
```

- 백엔드는 생성 파이프라인의 상태 전이, 환불 멱등성, 레몬 동시 차감·시간대, 스트리밍 파싱(로컬 HTTP 서버로 Gemini 흉내), 분량 보강, 도메인 서비스 규칙, 보안 설정을 검증한다.
- `OwnershipAccessTest` 는 남의 책·리뷰·알림·계정·관리자 API 를 다른 계정 토큰으로 두드려 막히는지 확인한다.
- `main` 으로의 push·PR 마다 GitHub Actions 가 두 테스트와 웹 빌드를 실행한다.

---

## 다음 계획

- 앱에도 적용: 좋아요·신고·추천·내 책 고치기·팔로우·알림, 다크 모드, 스토어 배포(EAS Build)
- 토큰을 httpOnly 쿠키로 (커스텀 도메인 연결 후) · 관리자 2단계 인증
- DB·Redis 기반 생성 작업 큐
- CD (main 머지 시 자동 배포 검증)
