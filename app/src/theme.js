import { Platform } from 'react-native';

export const colors = {
  primary: '#5C7A3E',
  primaryLight: '#7A9E5A',
  primarySoft: '#EEF5E8',
  primarySoftBorder: '#C8DFBB',
  background: '#FFFFFF',
  card: '#FFFFFF',
  paper: '#FFFEF5',
  text: '#2C2C2C',
  textMuted: '#888888',
  accent: '#F5C842',
  border: '#E8E0CC',
  borderNeutral: '#EEEEEE',
  error: '#E05C5C',
  danger: '#CC3333',
  dangerSoft: '#FFF0F0',
  dangerSoftBorder: '#FFCCCC',
  success: '#4CAF50',
  rating: '#B8860B',
  lemonSoft: '#FFF9E6',
  lemonBadge: '#FFF3C4',
  lemonBorder: '#F0D060',
  lemonText: '#8B6914',
  lemonTextSub: '#A07820',
  secondarySoft: '#EEF0FF',
  secondaryText: '#5566CC',
  tabInactive: '#AAAAAA',
  toast: 'rgba(30,30,30,0.82)',
  white: '#FFFFFF',
};

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 24 };

export const radius = { sm: 6, md: 10, lg: 12, xl: 16, pill: 999 };

/** 플랫폼별 그림자 (iOS shadow* / Android elevation) */
export const shadow = (level = 1) => {
  const presets = {
    1: { height: 1, opacity: 0.06, blur: 4, elevation: 2 },
    2: { height: 3, opacity: 0.08, blur: 8, elevation: 3 },
    3: { height: 4, opacity: 0.12, blur: 8, elevation: 4 },
    4: { height: 4, opacity: 0.25, blur: 8, elevation: 10 },
  };
  const p = presets[level] ?? presets[1];
  return Platform.select({
    ios: {
      shadowColor: '#000',
      shadowOffset: { width: 0, height: p.height },
      shadowOpacity: p.opacity,
      shadowRadius: p.blur,
    },
    android: { elevation: p.elevation },
    default: {},
  });
};

export const HIT_SLOP = { top: 10, bottom: 10, left: 10, right: 10 };
