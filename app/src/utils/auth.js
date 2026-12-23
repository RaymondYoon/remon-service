import AsyncStorage from '@react-native-async-storage/async-storage';

// AsyncStorage 인증 정보 저장소. 화면에서는 직접 쓰지 말고 AuthContext(useAuth)를 거친다.
const KEYS = {
  ACCESS_TOKEN: 'accessToken',
  REFRESH_TOKEN: 'refreshToken',
  USER: 'user',
};

export const saveAuth = ({ accessToken, refreshToken, user }) =>
  AsyncStorage.multiSet([
    [KEYS.ACCESS_TOKEN, accessToken],
    [KEYS.REFRESH_TOKEN, refreshToken],
    [KEYS.USER, JSON.stringify(user)],
  ]);

export const getToken = () => AsyncStorage.getItem(KEYS.ACCESS_TOKEN);

export const setToken = (accessToken) => AsyncStorage.setItem(KEYS.ACCESS_TOKEN, accessToken);

export const setRefreshToken = (refreshToken) => AsyncStorage.setItem(KEYS.REFRESH_TOKEN, refreshToken);

export const getRefreshToken = () => AsyncStorage.getItem(KEYS.REFRESH_TOKEN);

export const getUser = async () => {
  const raw = await AsyncStorage.getItem(KEYS.USER);
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
};

export const saveUser = (user) => AsyncStorage.setItem(KEYS.USER, JSON.stringify(user));

export const clearAuth = () =>
  AsyncStorage.multiRemove([KEYS.ACCESS_TOKEN, KEYS.REFRESH_TOKEN, KEYS.USER]);
