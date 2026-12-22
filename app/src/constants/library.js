import { colors } from '../theme';

export const READING_STATUS = {
  SAVED: { label: '읽고 싶어요', color: colors.tabInactive },
  READING: { label: '읽는 중', color: colors.primary },
  DONE: { label: '완독', color: colors.accent },
};

export const ALL_FILTER = 'ALL';

// 서재 탭 필터 (value = 백엔드 ReadingStatus, ALL 은 전체)
export const LIBRARY_FILTERS = [
  { value: ALL_FILTER, label: '전체' },
  { value: 'READING', label: '읽는 중' },
  { value: 'DONE', label: '완독' },
  { value: 'SAVED', label: '읽고 싶어요' },
];
