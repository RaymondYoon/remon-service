# Remon — Frontend

AI 단편소설 서비스 **Remon** 의 웹 (React 19, Create React App).
서비스 소개·화면은 [루트 README](../README.md) 에 있다.

## 실행

```bash
npm install
npm start            # http://localhost:3000
```

- API 주소 기본값은 `http://localhost:8080` — 바꾸려면 `.env.development` 의 `REACT_APP_API_URL`
- 백엔드는 `backend/run-dev.ps1` 로 띄운다

## 테스트 · 빌드

```bash
npm test -- --watchAll=false
npm run build        # CI 에서는 경고도 오류로 본다
```

## 더 보기

- 폴더 구조·페이지 목록·스타일 규칙: [`CLAUDE.md`](CLAUDE.md)
- 색은 `src/styles/variables.css` 의 CSS 변수만 쓴다 (다크/라이트 공용)
- 새 외부 주소(글꼴·API·스크립트)를 쓰면 `vercel.json` 의 CSP 에 추가해야 한다
