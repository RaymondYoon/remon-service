import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { colors } from '../../theme';

/** 화면 하단 토스트. useToast() 의 message 를 넘긴다 (빈 문자열이면 렌더하지 않음). */
export default function Toast({ message }) {
  if (!message) return null;
  return (
    <View style={styles.toast} pointerEvents="none">
      <Text style={styles.text}>{message}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  toast: {
    position: 'absolute',
    bottom: 90,
    alignSelf: 'center',
    maxWidth: '86%',
    backgroundColor: colors.toast,
    borderRadius: 20,
    paddingHorizontal: 20,
    paddingVertical: 10,
    zIndex: 999,
  },
  text: { color: colors.white, fontSize: 14, fontWeight: '600', textAlign: 'center' },
});
