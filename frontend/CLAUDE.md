# CLAUDE.md — Remon Service Frontend 작업 규칙

## 서비스 개요
Remon은 사용자가 키워드와 간단한 조건을 입력하면
AI가 짧은 전자책/소설을 생성해주는 서비스다.

---

## 작업 범위
- 이 파일이 있는 `frontend/` 폴더 내부만 읽고 수정한다.
- 상위 디렉터리나 `backend/`는 접근하지 않는다.

---

## 기술 스택
- React 19, react-router-dom v7
- axios 1.x (공통 인스턴스: `src/api/axiosInstance.js`)
- react-pageflip 2.0.3 — 책 넘기기 애니메이션
- lucide-react — 아이콘 (이모지 대신 사용, 🍋 로고·레몬만 예외)
- 상태관리: useState / useEffect + Context (테마 `ThemeProvider`, 생성 `BookGenerationContext`) — 전역 상태 라이브러리 없음
- CSS: `styles/variables.css`(토큰) + `styles/global.css`(공통 프리미티브) + 페이지/컴포넌트별 CSS
- 폰트: Pretendard(본문, jsDelivr) + Noto Serif KR(제목·본문 뷰어, Google Fonts) — `public/index.html` 에서 로드
- 코드 스플리팅: React.lazy + Suspense (모든 페이지 컴포넌트)

---

## 배포 현황
- **플랫폼**: Vercel
- **운영 URL**: `https://remon-service.vercel.app`
- **API 연결**: `REACT_APP_API_URL=https://remon-service-production.up.railway.app`
- 카카오 로그인 URL도 `REACT_APP_API_URL` 환경변수로 처리

---

## 보안 헤더 (`vercel.json`)
- 모든 응답에 CSP·X-Frame-Options·nosniff·Referrer-Policy·Permissions-Policy 를 붙인다
- CSP: 스크립트는 자기 출처만(인라인 스크립트 금지), 스타일은 인라인 + Google Fonts + jsDelivr, 그림은 https 전체, API 는 Railway 주소만
- **새 외부 주소를 쓰면(글꼴·API 주소 변경·분석 스크립트 등) `vercel.json` 의 CSP 에 추가**해야 한다 — 빠뜨리면 운영에서만 조용히 막힌다. `REACT_APP_API_URL` 을 바꿀 때도 `connect-src` 를 같이 바꾼다

---

## 환경 변수

| 키 | 값 (운영) | 설명 |
|---|---|---|
| `REACT_APP_API_URL` | `https://remon-service-production.up.railway.app` | 백엔드 API 기본 URL |

로컬 개발 시: `frontend/.env.local` 또는 `.env`에 `REACT_APP_API_URL=http://localhost:8080`

---

## 라우팅 구조
```
/                → Home.jsx            벤토 히어로(검색 — 제목·작가·장르·키워드, `/?q=` 로 검색어 전달·추천 책·레몬·만드는 법·이번 주 인기 책(3권이 안 되면 많이 읽힌 책) 목차·장르) + 정렬 탭 + 장르 칩 + 무한 스크롤 목록
/book/:id        → BookDetail.jsx      책 상세(벤토: 표지·정보·평점/읽는 시간/조회수·첫 장 미리보기·작가) + 서재 담기 + 별점/리뷰
/book/:id/edit   → BookEdit.jsx        내 책 고치기 — 표지 다시 만들기·제목·본문·공개 설정 (ProtectedRoute)
/admin           → AdminDashboard.jsx  관리자 화면 — 가입자·책·생성 실패·신고 현황, AI 사용량(`getAdminAiUsage` — Gemini·OpenAI 호출 수·토큰·마지막 오류), 최근 만든 책(`getAdminGenerations` — 책별 AI 호출 수·걸린 시간·본문 자동 점검 결과, CSS `ad-gen-`) (ProtectedRoute + 화면에서 isAdmin 확인)
/admin/users     → AdminUsers.jsx      관리자 가입자 목록 — 이메일·닉네임 검색, 계정 정지/해제, 닉네임 바꾸기(`adminChangeNickname`) (ProtectedRoute + 화면에서 isAdmin 확인)
/admin/reports   → AdminReports.jsx    관리자 신고 목록 — 신고 수·"목록에서 가려짐" 표시 (ProtectedRoute + 화면에서 isAdmin 확인)
/mypage/safety   → SafetyPage.jsx      신고 · 숨김 관리 — 숨긴 작가 목록·해제, 내 신고 내역 (ProtectedRoute)
/book/:id/read   → ReadPage.jsx        react-pageflip 책 본문 뷰어 (데스크톱 두 페이지 / 모바일 단일 페이지), 마지막 쪽에서 "다음 편 읽기" 또는 "다음에 읽을 책"(추천 3권 창), 도구 모음의 따옴표 버튼으로 문장 카드
/series/:id      → SeriesPage.jsx      시리즈 모아 보기 — 모든 편을 편수별로(갈래 표시), 내 서재 상태·"이어서 읽기" (CSS `sr-`)
/login           → Login.jsx           이메일 로그인 + 카카오 로그인 버튼 + "가입 없이 둘러보기"(체험 계정)
/signup          → Signup.jsx          회원가입
/forgot-password → ForgotPassword.jsx  비밀번호 찾기 — 이메일 → 인증번호 + 새 비밀번호 (로그인 화면의 링크는 메일 설정이 있을 때만 보임)
/library         → MyLibrary.jsx       내 서재 + "좋아요" 탭(좋아요한 책) (ProtectedRoute)
/my-books        → MyBooks.jsx         내가 만든 책 목록 + 반응 합계(조회수·좋아요·리뷰·완독률), 카드 아래 "읽은 사람 N명 · 완독 M%" (ProtectedRoute)
/generate        → GeneratePage.jsx    AI 책 생성 폼 + 레몬트리 + "아이디어 뽑기"(이야기 씨앗) (ProtectedRoute)
/writing/:id     → WritingPage.jsx     실시간 집필 화면 — 생성 중인 본문을 SSE 로 표시 (ProtectedRoute)
/explore         → ExplorePage.jsx     공개 책 탐색 + 작가 팔로우
/feed            → FeedPage.jsx        팔로잉 피드 (ProtectedRoute)
/profile/:userId → UserProfilePage.jsx 유저 프로필 + 팔로우 토글
/mypage          → MyPage.jsx          내 프로필 + 레몬트리 + 통계 (ProtectedRoute)
/oauth-callback  → OAuthCallback.jsx   카카오 OAuth 처리
```

---

## 파일 구조
```
src/
├── api/
│   ├── axiosInstance.js    — Axios 공통 인스턴스 (401 자동 재발급, 8초 타임아웃)
│   ├── bookApi.js          — 책 목록/상세/생성/AI 생성/탐색/피드/서재 ID 목록
│   ├── bookStream.js       — 생성 스트림 구독 (fetch + ReadableStream — EventSource 는 Authorization 헤더를 못 보냄)
│   ├── userApi.js          — 로그인/회원가입/프로필/레몬/닉네임/계정삭제
│   ├── followApi.js        — 팔로우/언팔로우/목록
│   ├── blockApi.js         — 작가 숨기기/해제/숨긴 목록
│   ├── reviewApi.js        — 리뷰 작성/목록/삭제
│   └── notificationApi.js  — 알림 목록/읽음 처리/미읽음 수
├── components/
│   ├── Header.jsx          — 떠 있는 유리 상단바(데스크톱 메뉴 + 알약 인디케이터, 레몬·테마·알림·책 만들기) + 모바일 하단 탭바
│   ├── BookCard.jsx        — 책 카드 (React.memo, 표지·장르 배지·✓ 배지·생성 상태, `footer` 슬롯, `to`/`linkState`/`showAuthor`)
│   ├── BookList.jsx        — `BookGrid`, `BookGridSkeleton`, `revealDelay` + 기본 `BookList`(로딩/오류/빈 상태 포함)
│   ├── ui/                 — 공통 UI: Reveal(스크롤 등장), BentoCard(글로우·틸트), SegmentedTabs(알약 탭), PageHeader, EmptyState
│   ├── book/               — 책 상세 구역: BookSeries(시리즈 순서), BookSequels(이어지는 이야기), BookRecommendations(다음에 읽을 책 — 책 상세·읽기 화면 공용, 자체 CSS `rec-`), BookReviews(리뷰 목록·작성·작가의 답글), QuoteCard(문장 카드 창 — 자체 CSS `qc-`, 그림은 `utils/quoteCard.js` 가 캔버스로 그린다. 색은 CSS 변수에서 읽는다), Stars — 스타일은 `pages/BookDetail.css`
│   ├── auth/AuthLayout.jsx — 로그인·회원가입 공통 레이아웃 (브랜드 카드 + 폼 카드)
│   ├── Avatar.jsx          — 프로필 캐릭터(SVG 11종, 기본 레몬) + `AVATARS` 목록 — 키는 백엔드 `Avatar` 와 같아야 함. 캐릭터 색은 그림 고유 고정값
│   ├── DefaultCover.jsx    — 표지 없는 책의 기본 표지 (장르별 색감 + 제목, 부모는 position: relative)
│   ├── LemonTree.jsx       — CSS/SVG 레몬 나무 시각화 (레몬 개수별 3단계)
│   ├── LemonSqueeze.jsx    — 책을 만들 때 레몬을 짜는 동작 (꾹 눌림 → 즙 방울, 1초. 움직임 줄이기를 켜면 생략)
│   ├── Toast.jsx           — 토스트 알림 UI
│   ├── ProtectedRoute.jsx  — 로그인 필요 라우트 가드
│   ├── GenerationToast.jsx — 전역 책 생성 진행/완료 토스트 (`/writing/*` 에서는 숨김)
│   └── generate/           — GeneratePage 섹션 컴포넌트
│       ├── generateOptions.js — 장르·문체·분위기·결말·시점·성격 상수와 최대 개수
│       ├── storySeeds.js   — "아이디어 뽑기" 가 채워 넣는 준비된 설정 27개 (값은 generateOptions 와 맞아야 함 — storySeeds.test.js 가 확인)
│       ├── LemonPanel.jsx, GenerateField.jsx, ChipGroup.jsx
│       └── KeywordInput.jsx, NameListInput.jsx (주인공/조연)
├── context/
│   └── BookGenerationContext.jsx — 전역 생성 상태 (SSE 스트림 + 2초 폴링, 페이지 이동해도 유지)
├── hooks/
│   ├── useInfiniteBooks.js — 무한 스크롤 페이지네이션 (params에 sort 포함 — 변경 시 자동 초기화·재조회)
│   ├── usePagination.js    — 책 뷰어 화면 크기·페이지 분할·현재 페이지 상태 (글자 크기 바뀌면 재분할)
│   ├── useDemoLogin.js     — 체험 계정으로 들어가기 (로그인 화면·홈). 체험 계정인지는 `utils/auth` 의 `isDemo()`, 막힌 기능(403 `DEMO_RESTRICTED`)은 `axiosInstance` 가 토스트로 알린다
│   ├── useReadAloud.js     — 소리로 듣기 (읽기 화면 — Web Speech 로 펼친 쪽을 문장 단위로 읽고, 다 읽으면 다음 쪽으로)
│   ├── useInstallApp.js    — "앱으로 설치" 버튼 표시 여부·동작 (상단 메뉴·홈·마이페이지 공용)
│   ├── useCurrentUser.js   — 로그인 사용자 정보(localStorage) 상태 — `updateStoredUser` 로 바꾸면 헤더 등에 바로 반영
│   ├── useTheme.js         — `ThemeProvider` + `useTheme()` (data-theme + localStorage, 헤더·뷰어가 같은 상태 공유)
│   └── useToast.js         — 토스트 알림 상태 관리
├── pages/
│   ├── Home.jsx, BookDetail.jsx, ReadPage.jsx
│   ├── GeneratePage.jsx, MyLibrary.jsx, MyBooks.jsx, MyPage.jsx
│   ├── ExplorePage.jsx, FeedPage.jsx, UserProfilePage.jsx
│   ├── Login.jsx, Signup.jsx, OAuthCallback.jsx
│   └── (CSS 는 필요한 페이지만 — Explore·MyBooks·Login·Signup·OAuthCallback 은 공통 클래스만 사용)
├── styles/
│   ├── variables.css       — CSS 변수 (색·폰트·간격·반경·그림자·모션, 다크/라이트)
│   └── global.css          — 공통 프리미티브 (.page, .btn, .chip, .bento, .seg, .input, .state, .skeleton, .reveal …)
└── utils/
    ├── format.js           — formatCount, readingMinutes(500자/분), splitParagraphs
    ├── cover.js            — `coverUrl(url, 폭)` 표지를 필요한 크기로 줄인 Cloudinary 주소 — 표지 `<img>` 는 원본 주소를 그대로 쓰지 않는다
    ├── auth.js             — 토큰/유저 저장·조회, JWT 만료 확인
    ├── installPrompt.js    — 홈 화면 앱 설치(설치 신호 보관, `index.js` 에서 먼저 불러옴) — 아이콘·이름은 `public/manifest.json`
    ├── sseParser.js        — SSE 텍스트 조각 → 이벤트 파서
    └── paginateContent.js  — 본문을 렌더 높이 기준으로 페이지 분할하는 DOM 유틸
```

---

## UI 구조
- **헤더 (>900px)**: 떠 있는 유리 알약 바 — 로고 / 메뉴(홈·둘러보기·피드·서재·내 책, 활성 메뉴 아래 미끄러지는 알약) / 🍋 레몬 · 테마 · 알림 벨 · 책 만들기 · 아바타
- **하단 탭바 (≤900px)**: 홈 · 둘러보기 · 만들기(가운데 강조) · 서재 · 마이. 읽기(`/book/:id/read`)·집필(`/writing/*`) 화면에서는 숨김. 토스트는 탭바 위로 올라감
- **로그아웃**: 마이페이지 계정 카드 (드로어는 제거됨)
- **다크모드**: 헤더 달/해 아이콘, 읽기 화면 툴바에서도 전환 — `ThemeProvider` 가 `data-theme` + localStorage 관리
- **모션**: 섹션·카드는 `Reveal`(IntersectionObserver 하나 공유)로 등장, 버튼·칩은 누를 때 살짝 눌림. `prefers-reduced-motion` 이면 모두 끔
- **반응형 기준**: 375px / 1440px 에서 가로 넘침 없어야 함 (`.page` 는 `overflow-x: clip`)

---

## 디자인 시스템 (Remon 톤)
- **컨셉**: 에디토리얼(잡지) + 모던 테크. 따뜻한 종이색 바탕, 차콜 글씨, 포인트 색은 하나.
- **Background**: 라이트 `#faf9f6` / 다크 `#0c0c0e` (`--color-bg`), 카드 `#fff` / `#131316`
- **Text**: 라이트 `#18181b` / 다크 `#f4f4f5` (`--color-text`)
- **Primary (유일한 포인트 색)**: 세이지 그린 `#4f6f4e` / 다크 `#9cc498` (`--color-primary`, 위 글씨 `--color-on-primary`)
- **Accent**: `#f5c842` 레몬 — 레몬 경제(배지·레몬트리)에만 사용
- **글꼴**: 제목·책 제목은 `--font-serif`(Noto Serif KR), 나머지는 `--font-sans`(Pretendard), 본문 줄 간격 1.7
- **카드**: 1px 테두리 벤토 카드(`.bento-card`, radius 22px) — 마우스 위치에 은은한 글로우, `BentoCard tilt` 면 살짝 기울어짐(포인터 기기만)
- **토큰**: 간격 `--space-1..8`, 반경 `--radius-sm/md/lg/xl/pill`, 그림자 `--shadow-sm/md/lg`, 모션 `--ease-out`/`--ease-spring`/`--dur`
- **표지 없을 때**: `DefaultCover` — 장르별 그라데이션(`--cover-{장르}-a/b/ink`) + 제목. 장르가 없으면 레몬색(`--cover-default-*`)
- **CSS 클래스 이름 충돌 주의**: CRA 는 모든 CSS 를 전역으로 합치므로 페이지 전용 클래스에는 접두어를 붙인다 (예: `.detail-keyword`)
- 신규 색상은 반드시 `variables.css`에 먼저 추가한 뒤 사용한다.
- 하드코딩된 색상값은 사용하지 않는다 (`#FFF9E6` 같은 의미 있는 고정값 예외).

---

## 레몬 시스템 (프론트엔드)
- Header: `GET /api/users/me/lemon` 60초 폴링 + 생성 상태가 바뀔 때 다시 조회 → 🍋 N 배지 (누르면 마이페이지)
- GeneratePage: LemonTree 표시 + "보유 레몬 N개 · 오늘 N/{maxDaily}회 사용" (현재 하루 2개), 레몬 0개 시 생성 버튼 비활성화
- 생성 실패(FAILED) 시 서버가 레몬을 자동 환불 — 실패 토스트에 환불 안내
- MyPage: LemonTree + 통계 (남은/사용/한도)
- 리뷰 보너스: 리뷰 작성 응답의 `lemonRewarded` 가 true 면 토스트 + `window` 이벤트 `remon:lemon-changed`(헤더가 레몬을 다시 읽는다). 레몬 조회의 `bonusAvailable` 로 "리뷰를 쓰면 +1" 안내(홈·만들기·마이페이지). 보너스를 받은 날은 `lemonCount` 가 `maxDaily` 보다 클 수 있다
- LemonTree 단계: 0개=앙상한 나무 / 1~3개=잎+열매 / 4개 이상=풍성+최대 8개

---

## 책 생성 옵션 (GeneratePage)
- 옵션 값·최대 개수는 `components/generate/generateOptions.js` 에서 관리 (백엔드 프롬프트 매핑과 값 일치 필요)
- **키워드**: 최대 4개 (태그 형식, Enter/쉼표로 추가)
- **장르** 9종: SF / 판타지 / 로맨스 / 일상 / 공포 / 액션 / 스릴러 / 드라마 / 느와르
- **분위기** 10종, 최대 2개 (마지막 1개는 해제 불가)
- **결말**: 해피엔딩(HAPPY) / 새드엔딩(SAD) / 열린결말(OPEN)
- **주인공 이름**: 최대 3명 (비워두면 AI가 결정) / **조연**: 최대 4명
- **한 줄 시놉시스**: 선택, 100자
- **서술 시점**: 3인칭(기본) / 1인칭
- **주인공 성격** 17종, 최대 3개 (다시 누르면 해제)
- 분량은 6000자 내외로 고정 (서버 프롬프트)
- **이어 쓰기(`?sequelOf=`)**: 장르·주인공·서술 시점은 잠긴 칸(`.gen-locked`)에 보여 주기만 하고, 이번 편에서 벌어질 일(시놉시스)·키워드(앞 편 값으로 시작)·새로 등장하는 인물·분위기·결말만 입력받는다. 주인공 이름·성격·시점은 보내지 않는다(서버가 앞 편을 따름). "아이디어 뽑기"·"입력 지우기" 는 숨김
- 입력은 localStorage `remon_generate_draft_{userId}` 에 임시 저장(이어 쓰기 제외) — 불러올 때 지금 고를 수 있는 값만 받는다. 제출하면 지운다
- 제출 후 `startGeneration(bookId)` → `/writing/:id` 로 이동해 써지는 과정을 표시. 다른 페이지로 가도 `BookGenerationContext` 가 이어받아 토스트로 표시 (완료 판정은 상태 폴링 기준)

---

## 책 뷰어 (ReadPage)
- 구조: `ReadPage.jsx`(화면·저장) + `hooks/usePagination.js`(크기·분할·현재 페이지) + `utils/paginateContent.js`(분할 알고리즘)
- `usePortrait={dim.isMobile}` — 모바일(≤640px) 단일 페이지, 데스크톱 두 페이지. 쪽 크기는 `getPageDimensions` 가 종이책 비율(가로:세로 0.68~0.72)로 맞춘다 — 세로에 맞춰 가로를 정하고(쪽 가로 최대 640px), 가로가 막히면 세로를 줄인다. 화면이 낮으면(쪽 높이 500px) 가로 400px 까지는 쓴다
- 페이지 분할: 화면 밖 측정용 프레임(`PageMeasureFrame`)의 실제 본문 칸 높이 기준 — 문단 → 문장 → 글자(이진 탐색) 순으로 쪼개 빈 공간 최소화
- 창 크기 변경 시 300ms 디바운스 후 재분할, 읽던 위치는 진행률 기준으로 유지
- 시작 페이지: 라우터 state `lastReadPage` → localStorage(`remon_page_{email}_{bookId}`) → 0
- 키보드 방향키 지원 (← →)
- 상단 툴바: 글자 크기 6단계(14~20px, localStorage `remon_read_font`, 바꾸면 재분할) + 다크 모드 전환. 상단 진행 바
- 읽은 페이지 localStorage + 서버 양쪽 저장 (debounce 1500ms), 마지막 페이지 도달 시 완독(DONE) 처리
- **ReadPage 방문 시 `startReading` 자동 호출** — 서재에 없는 책도 READING으로 자동 등록
- GPU 가속(`will-change`, `translateZ(0)`) — 안드로이드 책 넘김 버벅임 방지

---

## 홈 ✓ 배지 동작 방식
- `GET /api/library/my-reading-book-ids`로 READING + DONE 상태 bookId 목록 조회
- BookCard에 ✓ 배지는 해당 목록에 있는 책(읽기 시작한 책)에만 표시
- ReadPage 방문 → `startReading` upsert → 다음 홈 방문 시 ✓ 배지 표시

---

## 인증 유틸리티 (`src/utils/auth.js`)
- `saveAuth(data)` — accessToken + refreshToken + user 분리 저장
  - localStorage 키: `accessToken`, `refreshToken`, `user`
- `getToken()` — `accessToken` 키로 읽음
- `isLoggedIn()` — 토큰 존재 + JWT 만료 여부 동시 확인
- `clearAuth()` — accessToken, refreshToken, user 전체 제거
- 인증이 필요한 페이지는 반드시 `ProtectedRoute`로 감싼다

## axiosInstance 동작 (`src/api/axiosInstance.js`)
- BASE_URL: `REACT_APP_API_URL` 환경변수
- 요청 타임아웃: 8초
- 요청 인터셉터: `accessToken`을 `Authorization: Bearer` 헤더에 자동 첨부
- 401 응답 시: `POST /api/auth/refresh`로 refreshToken 전송 → 새 accessToken **과 새 refreshToken** 저장 후 원래 요청 재시도 (리프레시 토큰은 쓸 때마다 바뀐다)
- 서버 오류 메시지는 `api/errors.js` 의 `getErrorMessage(err, fallback)` 로 꺼낸다 (응답 형식 `{ error, code }`)
- 회원가입: `GET /api/auth/email-verification` 이 `required: true` 면 인증번호 줄을 보여 주고 `emailCode` 를 함께 보낸다
- 카카오 로그인 실패는 `/oauth-callback?error=email_exists|cancelled|state` 로 온다
  (백엔드는 토큰 없음/만료 시 401, 권한 부족 시 403 을 반환)
- 동시 다발 401 요청은 큐(failedQueue)로 처리
- 갱신 실패 시 clearAuth + `/login` 리다이렉트

---

## API 연동 규칙
- 모든 API 호출은 `src/api/axiosInstance.js`를 통한다 (직접 axios 임포트 금지)
- 인증 토큰은 axiosInstance 인터셉터가 자동 첨부
- 401 응답 시 자동 로그아웃 + `/login` 리다이렉트 (인터셉터 처리됨)
- API 함수는 도메인별로 분리:
  - `src/api/userApi.js` — 로그인, 회원가입, 프로필, 레몬
  - `src/api/bookApi.js` — 책 목록, 상세, AI 생성, 탐색, 피드, 서재 ID
  - `src/api/followApi.js` — 팔로우/언팔로우
  - `src/api/reviewApi.js` — 리뷰 CRUD
  - `src/api/notificationApi.js` — 알림

---

## 앞으로 할 작업
- [ ] CD (자동 배포) — CI 는 구축됨 (PR/main 푸시 시 `npm run build`)
- [ ] 광고 보고 레몬 추가 획득
- [ ] 서비스 스크린샷 촬영 및 `docs/screenshots/` 추가
- [x] 유틸 테스트 (Jest — `utils/auth`, `utils/paginateContent`), CI 에서 실행
- [ ] 컴포넌트·훅 테스트 (React Testing Library) — `components/book/*.test.jsx` 로 시작함. CRA 의 Jest 는 react-router v7 을 못 찾으므로 `jest.mock("react-router-dom", …, { virtual: true })` 로 흉내 낸다
- [x] 평점순/조회수순 정렬 무한 스크롤 (커서 = 지금까지 받은 개수, 중복은 id 로 제거)

---

## 코드 수정 원칙
1. 파일을 먼저 Read한 뒤 수정한다.
2. 요청된 범위 외 수정(리팩터링, 주석 추가 등)은 하지 않는다.
3. 새 라이브러리는 꼭 필요한 경우에만 추가한다.
4. CSS는 `variables.css`의 변수를 우선 사용한다. 하드코딩 금지 (의미 있는 고정값 예외).

---

## Git / 커밋 규칙
- 사용자가 명시적으로 요청할 때만 커밋한다.
- 커밋 메시지: `feat:` / `fix:` / `style:` / `refactor:` / `docs:`
