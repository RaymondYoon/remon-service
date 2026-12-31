# CLAUDE.md — Remon Service 프로젝트 전체 개요

## 프로젝트 개요
**Remon**은 AI가 전자책/소설을 자동 생성해주는 웹 서비스다.
사용자가 키워드(최대 4개), 장르(9종), 분위기(10종, 다중 선택), 결말 방향, 주인공 이름(최대 3명)·성격(17종, 다중 선택)·서술 시점·한 줄 시놉시스·조연(최대 4명)을 입력하면
Google Gemini(gemini-3.5-flash-lite)가 6000자 내외의 단편 소설을 생성한다.
레몬 경제 시스템(하루 2회 제한)과 소셜 기능(팔로우, 리뷰, 피드)을 갖추고 있다.

---

## 배포 URL

| 서비스 | URL |
|--------|-----|
| 프론트엔드 (Vercel) | https://remon-service.vercel.app |
| 백엔드 API (Railway) | https://remon-service-production.up.railway.app |
| Swagger UI | 운영은 닫혀 있음 (`SWAGGER_ENABLED=true` 일 때만 `/swagger-ui.html`) — 로컬 dev 는 항상 열림 |
| 헬스체크 | https://remon-service-production.up.railway.app/actuator/health |

---

## 기술 스택

### 백엔드 (`backend/`)
- **언어/프레임워크**: Java 17, Spring Boot 3.5.5
- **인증**: Spring Security + JWT (jjwt 0.12.6), 카카오 OAuth 2.0
- **DB**: MySQL 8 (Railway) / H2 (테스트)
- **ORM**: Spring Data JPA + Hibernate
- **AI (텍스트)**: Google Gemini API (gemini-3.5-flash-lite)
- **AI (이미지)**: OpenAI API (`gpt-image-2.5-sunburst`, `OPENAI_IMAGE_MODEL` 로 교체 가능) — 표지 이미지 생성, b64_json 응답
- **이미지 CDN**: Cloudinary (cloudinary-http45:1.39.0)
- **Rate Limiting**: bucket4j-core 8.10.1
- **API 문서**: springdoc-openapi 2.8.3 (Swagger UI)
- **빌드**: Gradle, nixpacks (Railway)
- **배포**: Railway (JVM `-Xms128m -Xmx400m`)

### 프론트엔드 (`frontend/`)
- **프레임워크**: React 19
- **라우팅**: react-router-dom v7
- **HTTP**: axios (공통 인스턴스, 401 자동 재발급)
- **책 뷰어**: react-pageflip 2.0.3
- **상태관리**: useState / useEffect (전역 라이브러리 없음)
- **스타일링**: CSS + CSS 변수 (다크/라이트 모드), 공통 프리미티브 `global.css`
- **아이콘·글꼴**: lucide-react, Pretendard + Noto Serif KR
- **코드 스플리팅**: React.lazy + Suspense
- **배포**: Vercel

### 앱 (`app/`)
- **플랫폼**: React Native 0.81.5 (Expo SDK 54)
- **네비게이션**: @react-navigation/native v7, Stack + BottomTabs (4탭)
- **HTTP**: axios (공통 인스턴스, 401 자동 재발급)
- **제스처**: react-native-gesture-handler (PanGestureHandler 스와이프)
- **저장소**: @react-native-async-storage/async-storage (토큰 관리)
- **SafeArea**: react-native-safe-area-context (노치/다이나믹 아일랜드 대응)
- **배포**: Expo Go (개발) / EAS Build (배포 예정)

### 인프라
- **로컬 개발**: Docker + docker-compose (MySQL 8 + Spring Boot)
- **DB 호스팅**: MySQL on Railway (내부 연결)
- **환경변수**: Railway 환경변수 (백엔드) / Vercel 환경변수 (프론트엔드)

---

## 모노레포 구조
```
remon-service/
├── backend/           — Java Spring Boot 백엔드
│   ├── src/main/java/com/remon/
│   ├── src/main/resources/
│   │   ├── application.properties          (운영 설정)
│   │   └── application-local.properties    (로컬 Docker 설정)
│   ├── build.gradle
│   ├── nixpacks.toml                        (Railway 빌드 플랜)
│   └── CLAUDE.md                            (백엔드 작업 규칙)
├── frontend/          — React 19 웹 프론트엔드
│   ├── src/
│   │   ├── api/, components/, hooks/, pages/, styles/, utils/
│   ├── public/
│   ├── package.json
│   └── CLAUDE.md                            (프론트엔드 작업 규칙)
├── app/               — React Native 모바일 앱 (Expo SDK 54) — 상세는 app/CLAUDE.md
│   ├── src/
│   │   ├── api/        — axiosInstance(401 재발급 1회), errors, authApi / bookApi / libraryApi / reviewApi / userApi
│   │   ├── context/    — AuthContext (useAuth: 로그인 상태, signIn / signOut)
│   │   ├── hooks/      — useAsyncData, useInfiniteBooks, useBookGeneration, usePageTurn, useReadingProgress 등
│   │   ├── components/ — common/ · book/ · generate/ · read/
│   │   ├── constants/  — config, generateOptions(웹과 동일 값), library, routes
│   │   ├── navigation/ — AppNavigator (Stack), MainTabs (BottomTabs 4탭)
│   │   ├── screens/    — 9개 화면 (훅·컴포넌트 조립만)
│   │   ├── utils/      — auth(AsyncStorage 토큰), paginate(페이지 분할 순수 함수), book
│   │   └── theme.js    — colors, spacing, radius, shadow
│   ├── App.js
│   ├── app.json
│   └── package.json
├── .github/workflows/ci.yml — CI (백엔드 빌드·테스트·JaCoCo, 프론트 테스트·빌드)
├── docker-compose.yml — 로컬 개발 환경 (MySQL + Spring Boot)
├── railway.json       — Railway 배포 설정
├── nixpacks.toml      — Railway 빌드 설정 (JDK17)
├── CHANGELOG.md       — 변경 이력
└── CLAUDE.md          — 이 파일 (프로젝트 전체 개요, 현재 상태)
```

---

## 주요 기능 (현재 상태)
> 기능이 추가·변경된 이력은 [`CHANGELOG.md`](CHANGELOG.md) 참고

### 책 생성
- **입력 옵션**: 키워드(최대 4) · 장르 9종 · 문체 2종(담백한 소설 — 기본 / 톡톡 튀는 이야기) · 분위기 10종(최대 2) · 결말(해피/새드/열린) · 주인공(최대 3명) · 성격 17종(최대 3) · 서술 시점(1/3인칭) · 한 줄 시놉시스 · 조연(최대 4명)
- **본문**: Gemini 3.5 Flash-Lite, 6000자 내외 — 장면 1~3 / 4~5 / 6~7 세 번에 나누어 써서 이어 붙임(`gemini.parts`), 짧으면 한 번 보강, 문체별 문장 규칙(담백한 소설은 작은 사건·절제된 문장, 톡톡 튀는 이야기는 훅·반전·대사 중심)·CoT 구상, 제목은 본문에 나온 사물·말에서, `[TITLE]`/`[CONTENT]` 구분자 파싱
- **표지**: 본문에서 뽑은 장면 설명(주인공 성별·겉모습) → OpenAI 이미지 모델(Studio Ghibli 스타일) → Cloudinary CDN, 실패해도 책은 완성 / 표지 없으면 장르별 색 + 제목 기본 표지(`DefaultCover`) / 관리자 일괄 생성 API
- **파이프라인**: `PENDING` → (트랜잭션 커밋 후) `GENERATING`(텍스트 → 표지) → `DONE`, 실패 시 `FAILED` + 레몬 자동 환불, 15분 넘게 멈춘 작업 자동 복구
- **진행 표시**: 웹은 실시간 집필 화면(`/writing/:id`) — SSE(`GET /api/books/{id}/stream`)로 본문이 써지는 과정을 그대로 표시, 다른 페이지로 가도 전역 `BookGenerationContext` 가 이어받아 토스트로 표시. 완료 판정은 상태 API 폴링(`step` TEXT/IMAGE/DONE/FAILED)이 기준, 완료 시 `BOOK_GENERATED` 알림 (앱은 만들기 화면 안에서 같은 스트림을 표시)

### 이어 쓰기 (시리즈)
- 완성된 공개 책이면 작가가 아니어도 "다음 이야기 쓰기"로 다음 편을 만든다 (레몬 1개, `parentBookId`)
- 장르·주인공·서술 시점·문체는 앞 편 그대로(서버가 장르·문체를 앞 편 값으로 고정, 프롬프트가 앞 편의 시점·인물을 따르게 함) — 웹 만들기 화면은 이번 편에 더할 것(벌어질 일·키워드·새 인물·분위기·결말)만 받는다
- 책 상세의 "이어지는 이야기" 구역에 다음 편 목록 + 쓰기 버튼, 다음 편에는 앞 편으로 가는 링크. 목록(홈·둘러보기)에는 일반 책처럼 섞여 보인다
- 다른 사람이 이어 쓰면 앞 편 작가에게 `SEQUEL` 알림
- 책 상세의 "시리즈 · N편째 이야기" 줄(첫 편부터 순서대로), 읽기 화면 마지막 쪽의 "다음 편 읽기" — 웹
- 시리즈 모아 보기(`/series/:id` — 시리즈의 모든 편을 편수별로, 여러 사람이 이어 써 갈래가 생기면 같은 편수에 여러 권, 어디까지 읽었는지와 "이어서 읽기") — 웹

### 내 책 고치기
- 완성된 내 책의 제목·본문 수정, 공개/나만 보기 전환 (웹 `/book/:id/edit`). 비공개 책은 모든 목록에서 빠지고 본인만 볼 수 있다
- 표지 다시 만들기 (레몬 1개, 실패하면 환불) — 같은 화면

### 레몬
- 하루 2개(`MAX_DAILY=2`) 충전 — 서비스 시간대(Asia/Seoul) 자정 기준, 생성 시 1개 소모(비관적 락으로 동시 요청 중복 차감 방지), 생성 실패 시 환불, 관리자(ADMIN)는 무제한
- 리뷰 보너스: 다른 사람의 책에 감상을 10자 이상 쓰면 레몬 +1 (하루 한 번, 그날만 — 받은 날은 3개까지)
- 레몬트리 시각화 + 책을 만들 때 레몬을 짜는 동작(`LemonSqueeze` — 홈의 "freshly squeezed"와 맞춤)

### 읽기 · 서재
- 웹 뷰어: react-pageflip, 데스크톱 2쪽 / 모바일 1쪽, 렌더 높이 기반 문장 단위 페이지 분할(`usePagination`), 창 크기 변경 시 재분할, 방향키 지원, 나무 책상/스탠드 불빛 테마, 글자 크기·다크 모드 툴바
- 앱 뷰어: 스와이프 애니메이션, 화면·글자 크기 기반 분할, 글자 크기 조절 (앱도 웹과 같은 디자인 톤)
- 소리로 듣기(웹 읽기 화면 — 브라우저 기본 음성으로 펼친 쪽을 읽고 자동으로 다음 쪽으로 넘김, 비용 없음)
- 서재: SAVED/READING/DONE 상태, 마지막 페이지 저장, 탭 필터, 홈 ✓ 배지(읽기 시작한 책)

### 탐색 · 소셜
- 홈: 최신순·평점순·조회수순 모두 무한 스크롤(평점순/조회수순은 쪽마다 Redis 5분 캐시), 스켈레톤 로딩, 제목·작가·장르·키워드 검색
- 탐색(장르 필터) · 피드(팔로잉 작가) · 작가 프로필 · 팔로우 · 별점 리뷰(1인 1개, 내 책에는 불가) · 공유 · 조회수(같은 사용자/IP 24시간 1회 집계)
- 알림: REVIEW / FOLLOW / LIKE / BOOK_GENERATED / SEQUEL / NEW_BOOK(팔로우한 작가의 새 책) / REVIEW_REPLY(내 리뷰에 작가의 답글) / ADMIN_NOTICE(관리자가 내 책을 비공개로 돌리거나 다시 공개), 헤더 뱃지 + 드롭다운
- 작가의 리뷰 답글(내 책에 달린 리뷰에 한 줄 답글 — 리뷰 쓴 사람에게 알림) · 문장 카드(읽기 화면에서 문장을 골라 표지·제목이 들어간 그림으로 저장·공유) — 웹
- 좋아요(책 상세 하트, 홈 "좋아요순", 서재 "좋아요" 탭, 작가에게 알림) · 신고(책·리뷰 → 관리자 `/admin/reports`, 신고 3건이 쌓인 책은 관리자가 확인할 때까지 목록에서 가림) — 웹
- 관리자 화면(`/admin` — 가입자·책·생성 실패·신고 현황, AI 사용량(Gemini·OpenAI 호출 수·토큰·마지막 오류), 최근 만든 책(책별 AI 호출 수·걸린 시간·본문 자동 점검 결과), 가입자 목록·계정 정지·닉네임 바꾸기 `/admin/users` — 정지된 계정의 책은 목록에서 빠진다, 책 비공개로 돌리기 — 책 상세에서 돌리고 관리자 화면에서 다시 공개, 작가와 관리자만 볼 수 있고 작가는 공개 설정을 바꿀 수 없다, 작가에게 알림. 관리자는 작가 프로필에서 비공개 책까지 모두 본다) — 웹
- 홈 "읽던 책 이어서 읽기", 내 책 반응 합계(조회수·좋아요·리뷰), 만들기 화면 입력 임시 저장 — 웹
- 다음 책 추천(책 상세 "이런 책은 어때요", 읽기 화면 마지막 쪽 "다음에 읽을 책" — 같은 작가·같은 장르 3권) · 만들기 화면 "아이디어 뽑기"(준비된 이야기 씨앗, AI 호출 없음) — 웹
- 이번 주 인기 책(홈 — 최근 7일 조회수·좋아요·리뷰 순, 3권이 안 되면 전체 조회수 순으로 대신) · 내 책 완독률(읽기 시작한 사람 중 다 읽은 사람) — 웹
- 작가 숨기기(숨긴 작가의 책·리뷰가 목록에서 빠짐) · 신고/숨김 관리 화면(`/mypage/safety`) — 웹
- 목록 카드에 "「앞 편」 다음 이야기" 표시, 표지는 Cloudinary 변환 주소로 줄여서 불러온다(`utils/cover.js`)
- 공유 미리보기: 메신저에 책 링크를 붙이면 책 제목·소개·표지가 뜬다 (`frontend/vercel.json` → 백엔드 `/share/book/{id}`)

### 계정 · 보안
- 이메일 + 카카오 OAuth(30초 단기 코드 교환 방식, state 확인), JWT Access 15분 / Refresh 7일(쓸 때마다 교체), 401 시 자동 재발급
- 이메일 가입 인증번호(메일 설정 `MAIL_API_KEY`·`MAIL_FROM` 이 있을 때만 켜짐), 같은 이메일로 이메일·카카오 계정을 자동으로 합치지 않고 안내
- 비밀번호 찾기(메일 인증번호 → 새 비밀번호, 바꾸면 다른 기기 로그인 끊김) · 회원 탈퇴(내 책·리뷰·팔로우 등 모두 삭제 — 다른 사람이 이어 쓴 책만 "탈퇴한 사용자" 이름으로 남김)
- 체험 계정: 가입 없이 둘러보기(로그인 화면·홈) — 여럿이 함께 쓰는 `DEMO` 역할 계정, 조회와 내 서재만 되고 책 만들기·리뷰·좋아요·팔로우 등은 403 `DEMO_RESTRICTED`, 2시간 뒤 끝남 (웹)
- 닉네임 주 2회 변경 제한, 이메일·닉네임 중복 방지
- 프로필 캐릭터: 기본 레몬 + 10종 중 선택 (웹·앱 마이페이지)
- IP 기준 Rate Limit (인증 10회/분, 그 외 60회/분), 관리자 API 는 ADMIN 전용
- 로그인 잠금(15분에 10번 틀리면 15분), 같은 IP 가입 하루 10개, 인증번호 메일 한 이메일 한 시간 5번, 가입 여부를 응답으로 알려 주지 않음
- 로그아웃·비밀번호 변경·탈퇴 시 이미 발급한 액세스 토큰도 즉시 끊김(`SessionGuard`), 관리자가 한 일 기록(`/admin` 화면)
- 보안 헤더(API: HSTS·CSP none / 웹: `frontend/vercel.json` 의 CSP 등) — 웹에서 새 외부 주소(글꼴·API·스크립트)를 쓰면 CSP 에 추가해야 한다
- 관리자 계정 비밀번호는 `ADMIN_PASSWORD` 환경변수로만 주입 (없으면 계정 미생성)
- 오류 응답 형식: `{ "error": "메시지", "code": "BOOK_NOT_FOUND" }`

### 인프라 · 품질
- Flyway(V1~V24) + `ddl-auto=validate`, DB 인덱스, Redis 캐시(`books-rating`/`books-views`)
- GitHub Actions CI: 백엔드 빌드 + 테스트(H2) + JaCoCo 리포트, 프론트 테스트(Jest) + 빌드
- 책 생성 지표(Micrometer `remon.book.generation*`) — `/actuator/metrics` 는 ADMIN 전용
- 서버 오류 알림: 책 생성·표지 실패가 30분에 3건 쌓이면 관리자에게 메일(`OpsAlertService` — 받는 주소 `ALERT_EMAIL`, 없으면 `MAIL_FROM`). AI 한도 초과(429)·OpenAI 크레딧 부족·Gemini 하루 한도 임박은 한 건만 있어도 바로 메일
- 본문 자동 점검(`StoryQualityChecker` — 주인공 이름·조연 누락, 분량. 쓰는 도중 빠진 인물을 다음 요청에 알려 주고, 남은 문제는 책별 생성 기록에 남김)
- 다크모드(CSS 변수), 에디토리얼 디자인(벤토 카드·유리 헤더·모바일 하단 탭바·스크롤 등장 모션), React.lazy 코드 스플리팅, SEO 메타 태그

---

## 로컬 개발 환경 실행

### 백엔드 (dev 프로파일 — Docker·MySQL·Redis·API 키 불필요, 권장)
```powershell
cd backend
.\run-dev.ps1     # gradlew bootRun --args='--spring.profiles.active=dev'
```
- H2 파일 DB(`backend/.localdb/`), 인메모리 캐시, CORS 에 localhost:3000 허용
- AI 키가 없으면 가짜 생성기(`DevAiConfig`)가 본문을 만든다 — 비용 없이 생성 흐름 개발 가능
- 관리자: `admin@remon.com` / `local-admin-1234` (로컬 전용)

### 백엔드 (Docker)
```bash
# 루트 디렉터리에서
cd backend && ./gradlew bootJar -x test
cd ..
docker compose up
```

### 프론트엔드
```bash
cd frontend
npm install
npm start    # API 주소 기본값 http://localhost:8080 (frontend/.env.development 로 변경)
```

### 앱 (React Native / Expo)
```bash
cd app
npm install
npx expo start            # 기본 실행 (LAN)
npx expo start --tunnel   # 실기기 테스트 시 (방화벽 환경)
npx expo start --clear    # 캐시 초기화 후 실행
```
- Expo Go 앱에서 QR 코드 스캔 또는 iOS/Android 시뮬레이터 실행
- API URL: `app/.env`의 `EXPO_PUBLIC_API_URL` (없으면 운영 서버, `app/.env.example` 참고)

---

## 앞으로 할 작업
- [x] 운영에 `ADMIN_PASSWORD` 환경변수 설정 (Railway 설정 완료)
- [x] 책 생성 스트리밍(SSE) — 웹·앱 완료 (앱은 만들기 화면 안에서 표시, 실기기 확인 필요)
- [x] 시리즈(이어쓰기)
- [ ] DB·Redis 기반 작업 큐 / 토큰 httpOnly 쿠키 전환
- [x] 카카오 이메일 자동 연동 중단 · 카카오 OAuth state · 리프레시 토큰 교체 · 이메일 가입 인증번호(코드 완료)
- [x] 운영에 메일 발송 설정(`MAIL_API_KEY`, `MAIL_FROM`, Brevo) — 가입 인증번호 켜짐. Brevo 의 IP 차단(Authorized IPs)은 꺼 둔다, API 키는 2027-12-26 만료(90일 안 쓰면 더 일찍)
- [x] 목록 API 개수 제한 (책 목록·내 책·탐색·피드 200, 이어 쓴 책 50, 리뷰 100, 알림 50)
- [x] Swagger 운영 비공개 (`SWAGGER_ENABLED=true` 로 열 수 있음)
- [x] 시리즈 한눈에 보기 · 내 책 고치기/비공개 (웹) / [ ] 앱에도 적용
- [x] 작가의 리뷰 답글 · 시리즈 모아 보기 · 문장 카드 (웹) / [ ] 앱에도 적용
- [x] 체험 계정 · 소리로 듣기 (웹) / [ ] 앱에도 적용
- [x] 공유 미리보기 · 표지 다시 만들기 · 좋아요 · 신고 (웹) / [ ] 앱에도 적용
- [x] 작가 숨기기 · 내 신고 내역 (웹) / [ ] 앱에도 적용
- [x] 비밀번호 찾기 (웹 `/forgot-password`) / [ ] 앱에도 적용
- [x] 다음 책 추천 · 아이디어 뽑기 (웹) / [ ] 앱에도 적용
- [x] 이번 주 인기 책 · 리뷰 보너스 레몬 · 완독률 (웹) / [ ] 앱에도 적용
- [ ] 보안 남은 것: 토큰을 httpOnly 쿠키로(커스텀 도메인 또는 Vercel 프록시 필요) · 관리자 2단계 인증 · 의존성 경고(Dependabot) 켜기
- [ ] 웹·앱 공용 상수·API 패키지 (현재 CRA·Metro 빌드 구조상 보류 — 워크스페이스 구성 필요)
- [ ] 앱 EAS Build 설정 및 스토어 배포 (iOS/Android)
- [ ] 앱 아이콘 레몬 이미지로 교체 (assets/icon.png, adaptive-icon.png)
- [ ] 앱 팔로우/알림 기능 연동 (BOOK_GENERATED, REVIEW, FOLLOW)
- [x] 앱 GenerateScreen 시놉시스·조연·주인공 여러 명·분위기/성격 다중 선택 (웹과 동기화)
- [ ] 앱 다크 모드 (모든 화면의 StyleSheet 를 테마 훅으로 바꿔야 함)
- [ ] CD (main 머지 시 자동 배포) — CI 는 구축됨
- [ ] Elasticsearch 도입 (키워드 검색 고도화)
- [ ] 광고 보고 레몬 추가 획득
- [x] 서비스 스크린샷 촬영 및 README 갱신 (`docs/screenshots/`)
- [x] 앱에 프로필 캐릭터 적용 (`react-native-svg`)
- [ ] 프로필 사진 업로드 기능 (아바타 이미지 → Cloudinary)
- [x] 테스트 코드 작성 (백엔드 JUnit 238개 — 생성 파이프라인·레몬·도메인 서비스·보안)
- [x] 프론트엔드 Jest (52개, CI 실행) / [ ] 컴포넌트·훅 테스트
- [x] 평점순/조회수순 정렬 무한 스크롤 지원
- [ ] Python 분석 스크립트 (생성 책 장르·분위기 분포, 사용자 활동 통계)
- [ ] Oracle Cloud 이전 검토 (Railway 메모리 제한 대응)
- [ ] Gemini 유료 플랜 전환 검토 (무료 한도 초과 시 503 — 현재 보류)
- [ ] 커스텀 도메인 연결 (Vercel + Railway)

---

## 작업 규칙
- **백엔드 작업**: `backend/CLAUDE.md` 참고
- **프론트엔드 작업**: `frontend/CLAUDE.md` 참고
- **앱 작업**: `app/` 폴더 — React Native (Expo SDK 54), API BASE_URL은 `app/src/api/axiosInstance.js`
- 커밋은 사용자가 명시적으로 요청할 때만 수행
- 커밋 메시지: `feat:` / `fix:` / `refactor:` / `docs:` / `style:`
