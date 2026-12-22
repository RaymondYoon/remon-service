import { Platform } from 'react-native';

// 웹(frontend/src/styles/variables.css)과 같은 톤: 종이색 바탕 + 차콜 글씨 + 포인트 색 하나(세이지 그린).
// 레몬 옐로우(accent)는 레몬 경제 화면에만 쓴다.
export const colors = {
  primary: '#4F6F4E',
  primaryLight: '#7FA87E',
  primarySoft: '#EEF3EC',
  primarySoftBorder: '#C9DAC6',
  onPrimary: '#FFFFFF',

  background: '#FAF9F6',
  backgroundSubtle: '#F2F0EB',
  card: '#FFFFFF',
  paper: '#FBF8F1',

  text: '#18181B',
  textSecondary: '#52525B',
  textMuted: '#71717A',
  textInverse: '#FAF9F6',

  border: '#E7E5DF',
  borderStrong: '#D6D3CB',
  borderNeutral: '#E7E5DF',

  accent: '#F5C842',
  lemonSoft: '#FFF7DB',
  lemonBadge: '#FFF3C4',
  lemonBorder: '#F0DC8C',
  lemonText: '#6B5310',
  lemonTextSub: '#8B6914',

  error: '#C2410C',
  danger: '#B91C1C',
  dangerSoft: '#FEF2F2',
  dangerSoftBorder: '#FECACA',
  success: '#4F6F4E',
  rating: '#D9A514',

  tabInactive: '#A1A1AA',
  toast: 'rgba(24,24,27,0.94)',
  scrim: 'rgba(12,12,14,0.55)',
  white: '#FFFFFF',
};

// 표지 없는 책의 기본 표지 색 (웹 --cover-{장르}-* 와 같은 값)
export const coverColors = {
  default: { bg: '#FFE9A8', ink: '#5C4A12' },
  SF: { bg: '#1D2B53', ink: '#E6ECFF' },
  판타지: { bg: '#B9A3EC', ink: '#3A2670' },
  로맨스: { bg: '#F7B6C6', ink: '#7A2440' },
  일상: { bg: '#C3DFAE', ink: '#2F4D24' },
  공포: { bg: '#2A1215', ink: '#F3DCDC' },
  액션: { bg: '#F5A66B', ink: '#6B2D0A' },
  스릴러: { bg: '#1F2A30', ink: '#DFEAEE' },
  드라마: { bg: '#DCC0A0', ink: '#523A22' },
  느와르: { bg: '#18181B', ink: '#E4E4E7' },
};

// 제목·본문용 명조. 기기에 들어 있는 글꼴을 써서 앱 용량을 늘리지 않는다.
export const fonts = {
  serif: Platform.select({ ios: 'AppleMyungjo', android: 'serif', default: 'serif' }),
};

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 24, xxxl: 32 };

export const radius = { sm: 8, md: 12, lg: 16, xl: 22, pill: 999 };

// 떠 있는 하단 탭바 (MainTabs) 치수 — 탭 화면 목록은 TAB_BAR_SPACE 만큼 아래 여백을 둔다
export const TAB_BAR = { height: 64, margin: 12, gap: 10 };
export const TAB_BAR_SPACE = TAB_BAR.height + TAB_BAR.gap + 24;

/** 플랫폼별 그림자 (iOS shadow* / Android elevation) */
export const shadow = (level = 1) => {
  const presets = {
    1: { height: 1, opacity: 0.05, blur: 4, elevation: 1 },
    2: { height: 4, opacity: 0.07, blur: 12, elevation: 3 },
    3: { height: 8, opacity: 0.12, blur: 20, elevation: 6 },
    4: { height: 10, opacity: 0.2, blur: 24, elevation: 10 },
  };
  const p = presets[level] ?? presets[1];
  return Platform.select({
    ios: {
      shadowColor: '#18181B',
      shadowOffset: { width: 0, height: p.height },
      shadowOpacity: p.opacity,
      shadowRadius: p.blur,
    },
    android: { elevation: p.elevation, shadowColor: '#18181B' },
    default: {},
  });
};

export const HIT_SLOP = { top: 10, bottom: 10, left: 10, right: 10 };
