# 🍋 Remon — AI 단편소설 생성 서비스

![Java](https://img.shields.io/badge/Java_17-ED8B00?style=flat&logo=openjdk&logoColor=white)
![Spring Boot](https://img.shields.io/badge/Spring_Boot_3.5-6DB33F?style=flat&logo=springboot&logoColor=white)
![React](https://img.shields.io/badge/React_19-61DAFB?style=flat&logo=react&logoColor=black)
![Expo](https://img.shields.io/badge/Expo_SDK_54-000020?style=flat&logo=expo&logoColor=white)
![MySQL](https://img.shields.io/badge/MySQL_8-4479A1?style=flat&logo=mysql&logoColor=white)
![Redis](https://img.shields.io/badge/Redis-DC382D?style=flat&logo=redis&logoColor=white)
![Railway](https://img.shields.io/badge/Railway-0B0D0E?style=flat&logo=railway&logoColor=white)
![Vercel](https://img.shields.io/badge/Vercel-000000?style=flat&logo=vercel&logoColor=white)

> 키워드 몇 개와 취향을 고르면 AI가 6,000자 단편소설과 표지를 만들어 주고, 책처럼 넘겨 읽을 수 있는 웹 + 모바일 서비스

| | |
|---|---|
| 서비스 | https://remon-service.vercel.app |
| API 문서 (Swagger) | https://remon-service-production.up.railway.app/swagger-ui.html |
| 헬스체크 | https://remon-service-production.up.railway.app/actuator/health |

![홈 화면](docs/screenshots/web-home.png)

---

## 무엇을 하는 서비스인가

1. **고른다** — 키워드(최대 4개), 장르 9종, 분위기 10종, 결말, 주인공 이름·성격, 서술 시점, 한 줄 시놉시스, 조연
2. **만든다** — Google Gemini 가 본문을, OpenAI 이미지 모델이 표지를 생성한다. 본문은 **써지는 과정이 실시간으로 화면에 흘러나오고**(SSE), 다른 페이지로 이동해도 백그라운드에서 계속 진행된다
3. **읽는다** — 웹은 책장을 넘기는 뷰어(react-pageflip), 앱은 스와이프 뷰어. 읽던 페이지는 저장된다
4. **나눈다** — 서재, 별점·리뷰, 팔로우, 팔로잉 피드, 알림

책 생성에는 **레몬**이 든다. 레몬은 하루 2개 충전되고 생성 1회에 1개를 쓰며, 생성이 실패하면 자동으로 환불된다.

---

## 기술 스택

| 영역 | 기술 |
|------|------|
| Backend | Java 17, Spring Boot 3.5, Spring Security + JWT, Spring Data JPA, Flyway, Redis 캐시, Bucket4j, Micrometer |
| AI | Google Gemini `gemini-2.5-flash`(본문), OpenAI `gpt-image-1`(표지), Cloudinary(이미지 CDN) |
| Web | React 19, react-router-dom v7, axios, react-pageflip, CSS 변수(다크/라이트) |
| App | React Native 0.81 (Expo SDK 54), React Navigation v7, gesture-handler, AsyncStorage |
| Infra | Railway(백엔드·MySQL 8·Redis), Vercel(웹), Docker Compose(로컬), GitHub Actions(CI) |

---

## 아키텍처

```
  Web (Vercel, React 19)          App (Expo, React Native)
            │                              │
            └──────────── HTTPS ───────────┘
                           │
              ┌────────────▼─────────────┐
              │   Spring Boot (Railway)  │
              │  RateLimit → JWT → API   │
              │  책 생성 전용 스레드풀    │
              └──┬──────┬────────┬───────┘
                 │      │        │
           MySQL 8    Redis    외부 API
          (Flyway)   (정렬     ├─ Gemini      (본문)
                      캐시)    ├─ gpt-image-1 (표지)
                               ├─ Cloudinary  (표지 저장)
                               └─ Kakao OAuth (로그인)
```

### 책 생성 파이프라인

```
POST /api/books/generate
   │  레몬 차감(비관적 락) + Book 저장(PENDING)   ── 한 트랜잭션
   ▼
202 Accepted { id }        ← 클라이언트: GET /api/books/{id}/stream (SSE, 본문 조각) + /status 폴링(완료 판정)
   │
   │  트랜잭션 커밋 후(AFTER_COMMIT) 생성 스레드풀에 등록
   ▼
PENDING ─► GENERATING ─(본문 저장)─► GENERATING ─(표지 저장)─► DONE ─► 알림
               │
               └─ 예외 · 큐 포화 · 15분 넘게 멈춤 ─► FAILED + 레몬 환불(1회만)
```

---

## 구현하면서 풀었던 문제

### 1. 생성 중 서버가 죽어도 레몬과 상태가 꼬이지 않게

- **문제**: 본문 생성은 수십 초~수 분이 걸린다. 그 사이 배포·재시작·API 오류가 나면 책이 "생성 중"에 영원히 멈추고 레몬만 사라졌다. 또 트랜잭션이 커밋되기 전에 비동기 스레드가 먼저 돌면 아직 보이지 않는 행을 갱신하는 경쟁이 있었다.
- **해결**
  - 생성 작업은 책 저장 트랜잭션이 **커밋된 뒤에만** 시작한다 (`@TransactionalEventListener(AFTER_COMMIT)`).
  - 모든 상태 변경을 **조건부 UPDATE**(`WHERE status IN (...)`)로 바꿔, 이미 실패 처리됐거나 삭제된 책을 뒤늦게 끝난 작업이 되살리지 못하게 했다.
  - 실패 처리는 한 곳(`BookGenerationFailureService`)에 모으고 `lemon_refunded` 플래그의 조건부 UPDATE 로 **환불이 정확히 한 번만** 일어나게 했다.
  - 15분 넘게 멈춘 작업은 스케줄러가 찾아 실패 처리 + 환불한다.
- 관련 글: [비관적 락으로 레몬 중복 차감·중복 환불 방지](docs/remon-pessimistic-lock.md)

### 2. 화면 크기에 맞는 책 페이지 분할

- **문제**: 글자 수로 페이지를 자르면 폰트·화면 크기에 따라 넘치거나 반쯤 빈 페이지가 생긴다.
- **해결**: 숨김 DOM 에 문단을 하나씩 넣어 보며 **실제 렌더 높이**로 페이지를 나눈다. 문단이 경계에 걸리면 문장 단위로 쪼개 남은 공간을 채우고, 한 페이지보다 긴 문단은 이진 탐색으로 자른다. 창 크기가 바뀌면 다시 나누되 읽던 위치는 진행률 기준으로 유지한다 (`usePagination`, `paginateContent`).

### 3. LLM 응답을 안정적으로 파싱하기

- **문제**: JSON 으로 응답을 받으면 소설 본문의 따옴표·줄바꿈 때문에 파싱이 자주 깨졌다.
- **해결**: JSON 대신 `[TITLE]` / `[CONTENT]` 구분자 형식으로 받고, 구분자가 없을 때는 첫 줄을 제목으로 쓰는 fallback 을 뒀다. 500·503 은 간격을 두고 최대 3회 재시도한다.

### 4. 토큰 만료를 사용자가 모르게

- Access Token 15분 / Refresh Token 7일. 401 이 오면 클라이언트가 재발급 후 원래 요청을 다시 보낸다.
- 동시에 여러 요청이 401 을 받아도 **재발급은 한 번만** 수행하고 나머지는 그 결과를 기다린다 (웹·앱 공통).
- 카카오 로그인은 토큰을 URL 에 싣지 않는다. 30초짜리 단기 코드만 전달하고 클라이언트가 코드를 토큰으로 교환한다.

### 5. 무거운 정렬 쿼리와 조회수

- 평점순·조회수순 목록은 상관 서브쿼리가 들어가는 무거운 쿼리라 Redis 에 5분 캐시한다. 새 책이 완성되거나 삭제되면 캐시를 비운다.
- 조회수는 같은 사용자(비로그인은 IP)가 같은 책을 다시 열어도 **24시간에 한 번만** 집계해, 새로고침으로 순위를 올릴 수 없게 했다.

### 6. 운영에서 배운 것들

| 문제 | 원인 | 해결 |
|------|------|------|
| Railway 컨테이너가 OOM 으로 반복 재시작 | 기본 JVM 힙이 512MB 제한 초과 | `-Xms128m -Xmx400m` |
| 레몬이 한국 시간 오전 9시에 충전됨 | 서버 시간대(UTC)의 날짜로 "하루"를 계산 | 서비스 시간대(Asia/Seoul) 기준 날짜로 계산 (`BusinessTime`) |
| 표지가 항상 비어 있음 | gpt-image-1 은 URL 이 아니라 `b64_json` 을 반환 | Base64 디코딩 후 Cloudinary 업로드 |
| 표지 생성 타임아웃 | 세로 이미지 생성이 60초를 넘김 | 읽기 타임아웃 180초, 품질 `medium` |
| 책이 DONE 인데 표지가 없음 | 본문 저장 직후 DONE 처리 | 표지 저장이 끝난 뒤에 DONE 으로 전환 |
| Rate Limit 메모리가 계속 증가 | IP 별 버킷을 비우지 않는 Map | 만료되는 Caffeine 캐시로 교체, `X-Forwarded-For` 위조 차단 |
| `ddl-auto=update` 로 스키마가 임의 변경될 위험 | Hibernate 가 운영 DB 에 DDL 실행 | Flyway 마이그레이션 + `ddl-auto=validate` |

더 많은 이력은 [`CHANGELOG.md`](CHANGELOG.md) 와 [`backend/CLAUDE.md`](backend/CLAUDE.md) 의 트러블슈팅 표에 있다.

---

## 주요 기능

| 영역 | 내용 |
|------|------|
| 책 생성 | 옵션 선택 → 비동기 생성, 실시간 집필 화면(SSE 스트리밍), 단계별 진행 표시(본문 → 표지), 완료 알림, 실패 시 레몬 환불 |
| 읽기 | 웹: 2쪽 펼침(모바일 1쪽), 방향키, 다크/라이트 테마 · 앱: 스와이프 뷰어 · 공통: 마지막 페이지 저장, 이어 읽기 |
| 서재 | 저장됨 / 읽는 중 / 완독 상태, 읽기 시작하면 자동 등록 |
| 탐색 | 최신순 무한 스크롤, 평점순·조회수순, 제목·작가 검색, 장르 필터 |
| 소셜 | 작가 프로필, 팔로우, 팔로잉 피드, 별점·리뷰(책당 1개), 알림(리뷰·팔로우·생성 완료), 공유 |
| 계정 | 이메일 가입 + 카카오 로그인, 닉네임 변경(주 2회), 회원 탈퇴 |
| 보안 | IP 기준 Rate Limit(인증 10회/분, 그 외 60회/분), 관리자 API 분리, 로그 내 개인정보 마스킹 |

> 앱은 웹의 핵심 흐름(탐색 · 생성 · 읽기 · 서재 · 리뷰 · 작가 프로필)을 지원한다. 시놉시스·조연 입력, 팔로우·알림, 카카오 로그인은 아직 웹에만 있다.

---

## 프로젝트 구조

```
remon-service/
├── backend/                 Spring Boot API
│   └── src/main/java/com/remon/
│       ├── book/            책 조회·생성 (ai/ 에 Gemini·gpt-image-1 연동, service/ 에 생성 파이프라인)
│       ├── lemon/           레몬 충전·차감·환불
│       ├── library/         서재, 독서 상태
│       ├── review/ follow/ notification/
│       ├── user/            가입·로그인·카카오 OAuth·토큰
│       ├── security/ ratelimit/ config/ exception/ logging/ admin/
│       └── resources/db/migration/   Flyway V1~V6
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
- `GEMINI_API_KEY` / `OPENAI_API_KEY` 가 없으면 **가짜 생성기**가 6,000자 본문을 만들어 준다 (비용 없음, 표지는 기본 표지). 실제 생성을 보려면 실행 전에 환경변수로 키를 넣는다.
- 관리자 계정: `admin@remon.com` / `local-admin-1234` (로컬 전용)
- 카카오 로그인은 키가 있을 때만 동작한다 — 로컬에서는 이메일 가입을 쓴다.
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
| `KAKAO_CLIENT_ID`, `KAKAO_CLIENT_SECRET` | 카카오 로그인 |
| `ADMIN_PASSWORD` | 관리자 계정 비밀번호 (12자 이상). 비워 두면 관리자 계정을 만들지 않는다 |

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
cd backend  && ./gradlew test                    # JUnit 110개 (H2, 외부 API 불필요) + JaCoCo 리포트
cd frontend && npm test -- --watchAll=false      # Jest 27개 (인증 유틸, 페이지 분할, SSE 파서)
```

- 백엔드는 생성 파이프라인의 상태 전이, 환불 멱등성, 레몬 동시 차감, 도메인 서비스 규칙, 보안 설정을 검증한다.
- `main` 으로의 push·PR 마다 GitHub Actions 가 두 테스트와 웹 빌드를 실행한다.

---

## 다음 계획

- 앱에서도 생성 과정 실시간 스트리밍 (웹은 지원)
- 시리즈(이어쓰기), DB 기반 생성 작업 큐
- 앱: 시놉시스·조연 입력, 팔로우·알림, 스토어 배포(EAS Build)
- Refresh Token httpOnly 쿠키 전환 (커스텀 도메인 연결 후)
