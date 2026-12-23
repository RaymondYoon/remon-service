# CLAUDE.md — Remon 앱 (React Native / Expo)

## 프로젝트 개요
React Native(Expo SDK 54) 기반 모바일 앱.
백엔드 API 주소는 `EXPO_PUBLIC_API_URL` 환경변수(`app/.env`)로 지정하고, 없으면 운영 서버 `https://remon-service-production.up.railway.app`을 사용한다.

---

## 기술 스택
- **플랫폼**: React Native (Expo SDK 54)
- **네비게이션**: @react-navigation/native v7, Stack + BottomTabs
- **HTTP**: axios (공통 인스턴스, 401 자동 재발급)
- **제스처**: react-native-gesture-handler (PanGestureHandler)
- **저장소**: @react-native-async-storage/async-storage (토큰/유저 정보)
- **SafeArea**: react-native-safe-area-context
- **그림**: react-native-svg (프로필 캐릭터)
- **아이콘**: @expo/vector-icons (Feather, 별점만 FontAwesome) — 이모지 아이콘 대신 사용 (🍋 로고·레몬만 예외)
- **배포**: Expo Go (개발) / EAS Build (배포 예정)

---

## 폴더 구조
```
app/
├── App.js                      — 진입점: GestureHandlerRootView > SafeAreaProvider > AuthProvider > AppNavigator
├── app.json                    — Expo 설정 (name: Remon, splash: #FAF9F6)
├── .env.example                — EXPO_PUBLIC_API_URL 예시 (복사해서 .env 로 사용)
├── babel.config.js / metro.config.js
├── assets/                     — 아이콘, 스플래시 이미지
└── src/
    ├── api/                    — HTTP 계층 (화면은 여기 함수만 호출)
    │   ├── axiosInstance.js    — 토큰 첨부, 401 자동 재발급(동시 요청은 1회만), 세션 만료 콜백
    │   ├── errors.js           — getErrorMessage / getErrorCode (백엔드 { error, code } 형식)
    │   ├── authApi.js          — login, register(emailCode), logout, getEmailVerificationRequired, requestEmailCode
    │   ├── bookStream.js       — openGenerationStream (생성 SSE — XMLHttpRequest onprogress 로 읽음, 표시용)
    │   ├── bookApi.js          — getBooksCursor, getBookById, getExploreBooks, generateBook, getGenerationStatus
    │   ├── libraryApi.js       — getMyLibrary, addToLibrary, startReading, savePage, markAsDone
    │   ├── reviewApi.js        — getReviews, addReview
    │   └── userApi.js          — getLemon, updateNickname, updateAvatar, getMe, getUserProfile
    ├── context/
    │   └── AuthContext.js      — 인증 상태(status, user) + signIn / signOut / updateUser (useAuth)
    ├── hooks/
    │   ├── useAsyncData.js     — 로딩/오류/당겨서 새로고침 공용 (늦은 응답·언마운트 후 응답 무시)
    │   ├── useRefreshOnFocus.js — 화면 재진입 시 갱신 (탭 화면은 마운트가 유지되므로 필요)
    │   ├── useInfiniteBooks.js — 홈 목록 커서 무한 스크롤
    │   ├── useBookGeneration.js — 생성 요청 + 상태 폴링 (step: TEXT/REVISE/IMAGE) + 실시간 본문(live: { title, text })
    │   ├── useLemon.js         — 레몬 잔량 (포커스 시 갱신)
    │   ├── usePageTurn.js      — 페이지 넘김 상태 + 슬라이드 애니메이션
    │   ├── useReadingProgress.js — 읽는 중 처리, 페이지 디바운스 저장, 완독 처리
    │   └── useToast.js / useDebouncedValue.js / useIsMounted.js
    ├── components/
    │   ├── common/             — PressableScale(눌림 효과), Avatar(프로필 캐릭터 — 웹 Avatar.jsx 와 같은 그림·키), AvatarPicker, Button, IconButton, Chip, FilterChips, FormField, LemonBadge,
    │   │                         AuthLayout, TabHeader, StackHeader, StateViews(LoadingView/ErrorView/EmptyView), Toast
    │   ├── book/               — BookTile(2열 그리드: 홈·프로필), BookCard(가로형: 서재), BookCover(장르색 기본 표지),
    │   │                         StarRating/StarPicker, ReviewList, ReviewForm
    │   ├── generate/           — StepCard(01~03 단계 카드), Section, OptionGroup(단일·다중 선택), KeywordInput(키워드·주인공·조연 공용),
    │   │                         GeneratingPanel(단계 + 써지고 있는 본문)
    │   └── read/               — BookReader(뷰어 본체), PageView
    ├── constants/
    │   ├── config.js           — API_BASE_URL(EXPO_PUBLIC_API_URL), WEB_BASE_URL, 타임아웃
    │   ├── generateOptions.js  — 장르/분위기/결말/시점/성격 (웹과 같은 값)
    │   ├── library.js          — 독서 상태 라벨·색, 서재 필터
    │   └── routes.js           — 라우트 이름 (ROUTES)
    ├── navigation/
    │   ├── AppNavigator.js     — 인증 상태에 따라 로그인 스택 / 메인 스택 전환
    │   └── MainTabs.js         — 떠 있는 알약 하단 탭바 (홈 | 만들기 강조 | 서재 | 마이) — 커스텀 tabBar
    ├── screens/                — 화면은 훅·컴포넌트를 조립만 한다 (9개)
    │   ├── LoginScreen.js / SignupScreen.js
    │   ├── HomeScreen.js       — 소개 카드 + 2열 책 그리드 (검색, 장르 필터, 무한 스크롤, 작가명 → 프로필)
    │   ├── BookDetailScreen.js — 책 상세 (표지, 평점·읽는 시간·조회수, 읽기/서재담기/공유, 첫 장 미리보기, 이어지는 이야기, 리뷰 — 내 책은 리뷰 입력 없음)
    │   ├── GenerateScreen.js   — AI 책 생성 폼 (웹과 같은 항목: 시놉시스, 분위기 최대 2, 주인공 최대 3명, 성격 최대 3, 조연 최대 4명) — params.sequelOf 가 있으면 그 책의 다음 편 쓰기
    │   ├── ReadScreen.js       — 책 로드 후 BookReader 렌더 (params: bookId, initialPage?)
    │   ├── LibraryScreen.js    — 내 서재 (요약 통계·완독률, 독서 상태 필터, 마지막 읽은 페이지부터 이어 읽기)
    │   ├── MyPageScreen.js     — 프로필, 레몬, 프로필 캐릭터 선택, 닉네임 변경, 로그아웃
    │   └── UserProfileScreen.js — 작가 프로필 (팔로워/팔로잉 수, 공개 책 목록)
    ├── utils/
    │   ├── auth.js             — AsyncStorage 토큰/유저 저장소 (AuthContext·axiosInstance 전용)
    │   ├── sseParser.js        — text/event-stream 해석 (웹 utils/sseParser.js 와 같은 코드)
    │   ├── paginate.js         — 본문 페이지 분할 (순수 함수), readerLayout(글자 크기별 레이아웃)
    │   ├── readerPrefs.js      — 뷰어 글자 크기 저장 (AsyncStorage)
    │   └── book.js             — getAuthorName, formatRating, formatCount, readingMinutes
    └── theme.js                — colors, coverColors, fonts, spacing, radius, shadow(level), TAB_BAR, HIT_SLOP
```

---

## 코드 규칙
- **화면에서 axios / AsyncStorage 를 직접 쓰지 않는다** — API 는 `src/api/*Api.js`, 인증은 `useAuth()`
- 데이터 로딩은 `useAsyncData` (로딩·오류·새로고침 상태를 화면마다 다시 만들지 않는다)
- 오류 메시지는 `getErrorMessage(e, '기본 문구')` — `e.response?.data?.error` 를 직접 꺼내지 않는다
- 색·그림자는 `theme.js` 토큰 사용 (hex 하드코딩 금지), 라우트 이름은 `ROUTES`
- 선택 옵션(장르·분위기 등)은 `constants/generateOptions.js` — 웹과 값이 같아야 한다

## 디자인 (웹과 같은 톤)
- 종이색 바탕 `#FAF9F6` + 차콜 글씨 `#18181B`, 포인트 색은 세이지 그린 `colors.primary` 하나. 레몬 옐로우는 레몬 관련 화면에만
- 제목·책 제목·본문은 명조(`fonts.serif` — 기기 내장 글꼴: iOS AppleMyungjo / Android serif), 나머지는 시스템 글꼴
- 카드는 흰 바탕 + 1px 테두리 + `radius.xl`, 버튼·칩은 알약 모양. 선택된 칩은 차콜로 채움
- 누를 수 있는 요소는 `PressableScale`(또는 그걸 쓰는 Button/IconButton/Chip)로 만들어 눌림 효과를 통일
- 하단 탭바가 화면 위에 떠 있으므로 탭 화면의 스크롤 영역은 `paddingBottom: insets.bottom + TAB_BAR_SPACE`
- 다크 모드는 아직 없음 (`userInterfaceStyle: light`)

---

## 네비게이션 구조
```
NavigationContainer
  Stack.Navigator
    ▸ 비로그인 (status = signedOut):
        Login → Signup
    ▸ 로그인 (status = signedIn):
        Main (BottomTab)
          홈 | 만들기(강조) | 서재 | 마이  ← 4탭 (떠 있는 탭바)
        Read        (책 읽기)
        BookDetail  (책 상세)
        UserProfile (작가 프로필)
```

---

## 인증 방식
- `AuthContext` 가 앱 시작 시 AsyncStorage 의 세션을 복원 (`checking` → `signedIn` / `signedOut`)
- 로그인 성공 시 `accessToken`, `refreshToken`, `user(id, email, nickname, role, avatar)` 저장 (avatar 가 없는 예전 세션은 `GET /api/users/me` 로 한 번 채움)
- 모든 요청에 `Authorization: Bearer <accessToken>` 자동 첨부 (axiosInstance 인터셉터)
- 401 응답 시 `POST /api/auth/refresh` 로 재발급 후 원래 요청 재시도 — 동시에 여러 요청이 401 이어도 재발급은 1회
- 재발급이 거절되면(세션 만료) 저장소를 비우고 `AuthContext` 가 로그인 화면으로 전환 (네트워크 오류는 세션 만료로 보지 않음)

---

## 주요 화면 동작

### ReadScreen / BookReader (책 읽기)
- 본문을 화면 크기·글자 크기 기준으로 페이지 분할 (`utils/paginate.js`) — 바뀌면 다시 분할
- 글자 크기 6단계(14~20, 헤더 오른쪽 − / +) — 기기에 저장, 바꿔도 읽던 위치(진행률) 유지
- 페이지 전환: `Animated.spring` 슬라이드 (`usePageTurn`, `useNativeDriver: true`)
- 제스처: PanGestureHandler 스와이프 + 좌우 20% 탭
- 읽은 위치: 1.5초 디바운스 저장, 화면을 떠날 때 미저장분 즉시 저장, 마지막 페이지에서 완독 처리 (`useReadingProgress`)
- 서재에서 열면 마지막으로 읽은 페이지(`initialPage`)부터 시작

### GenerateScreen (AI 책 생성)
- 키워드(최대 4개) / 장르 9종 / 분위기 10종 / 결말 / 서술 시점 / 주인공 성격 17종(선택) / 주인공 이름(선택) — 앱은 각 1개씩 선택
- 요청 본문은 웹과 같은 형식: `tone`·`protagonistNames`·`protagonistTrait` 는 **배열**
- `POST /api/books/generate` → 202 + `{ id }` → `GET /api/books/:id/status` 3초 간격 폴링 (`useBookGeneration`)
- 상태 응답의 `step`(TEXT/IMAGE)으로 진행 문구 표시, 일시적 폴링 오류는 3회 연속까지 허용
- 생성 실패(FAILED) 시 서버가 레몬을 자동 환불 — 실패 안내 후 레몬 잔량 갱신

### HomeScreen
- `GET /api/books/cursor` (최신순 커서) 무한 스크롤, 검색어 300ms 디바운스
- 장르 필터는 받아온 목록에서 클라이언트 필터 (백엔드에 장르 파라미터 없음) — 결과가 적으면 다음 페이지를 이어서 받는다

---

## 앞으로 할 작업
- [ ] 앱 아이콘 레몬 이미지로 교체 (assets/icon.png, adaptive-icon.png)
- [ ] EAS Build 설정 및 내 폰에 직접 설치
- [ ] 플레이스토어 / 앱스토어 배포 검토
- [ ] 팔로우/언팔로우 기능 앱에 연동 (followApi 추가)
- [ ] 알림 기능 앱에 연동 (BOOK_GENERATED, REVIEW, FOLLOW)
- [ ] 카카오 OAuth 앱 지원 (딥링크 설정)
- [ ] 다크 모드 (theme.js 색을 테마별로 분리 필요)
- [ ] GenerateScreen 시놉시스·조연·주인공 여러 명 UI 추가 (웹 GeneratePage와 동기화)

---

## 로컬 실행
```bash
cd app
npm install
npx expo start            # 기본 실행 (LAN)
npx expo start --tunnel   # 실기기 테스트 시 (ngrok 터널 — 방화벽 환경)
npx expo start --clear    # 캐시 초기화 후 실행 (설정 변경 후 권장)
```

- Expo Go 앱에서 QR 코드 스캔 또는 iOS/Android 시뮬레이터 실행
- API 주소: `app/.env`에 `EXPO_PUBLIC_API_URL=http://<PC LAN IP>:8080` (변경 후 `npx expo start --clear`)

## 작업 규칙
- 커밋은 사용자가 명시적으로 요청할 때만 수행
- 커밋 메시지: `feat:` / `fix:` / `refactor:` / `docs:` / `style:`
- 외부 라이브러리 추가 시 Expo SDK 버전 호환 확인 필수 (`npx expo install` 권장)
- 에러 메시지 파싱: `getErrorMessage(e, fallback)` (`src/api/errors.js`)
