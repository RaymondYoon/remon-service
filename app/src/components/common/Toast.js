import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, radius, shadow, TAB_BAR_SPACE } from '../../theme';

/** 화면 하단 토스트 (차콜 알약). useToast() 의 message 를 넘긴다 (빈 문자열이면 렌더하지 않음). */
export default function Toast({ message, aboveTabBar = false }) {
  const insets = useSafeAreaInsets();
  if (!message) return null;
  const bottom = insets.bottom + (aboveTabBar ? TAB_BAR_SPACE : 24);
  return (
    <View style={[styles.toast, { bottom }]} pointerEvents="none">
      <Text style={styles.text}>{message}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  toast: {
    position: 'absolute',
    alignSelf: 'center',
    maxWidth: '86%',
    backgroundColor: colors.toast,
    borderRadius: radius.pill,
    paddingHorizontal: 20,
    paddingVertical: 12,
    zIndex: 999,
    ...shadow(3),
  },
  text: { color: colors.textInverse, fontSize: 14, fontWeight: '600', textAlign: 'center' },
});
