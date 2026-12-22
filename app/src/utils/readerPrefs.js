import AsyncStorage from '@react-native-async-storage/async-storage';

// 책 뷰어 글자 크기 설정 (기기에 저장)
const KEY = 'reader_font_size';

export const READER_FONT_SIZES = [14, 15, 16, 17, 18, 20];
export const DEFAULT_READER_FONT_SIZE = 16;

export const loadReaderFontSize = async () => {
  try {
    const saved = Number(await AsyncStorage.getItem(KEY));
    return READER_FONT_SIZES.includes(saved) ? saved : DEFAULT_READER_FONT_SIZE;
  } catch {
    return DEFAULT_READER_FONT_SIZE;
  }
};

export const saveReaderFontSize = (size) => AsyncStorage.setItem(KEY, String(size)).catch(() => {});
