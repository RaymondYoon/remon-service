import React from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { colors, radius } from '../../theme';

const STEP_MESSAGES = {
  TEXT: 'AI가 소설을 쓰고 있어요... ✍️',
  IMAGE: '표지를 그리고 있어요... 🎨',
};

/** 생성 진행 표시 (step: 'TEXT' | 'IMAGE') */
export default function GeneratingPanel({ step }) {
  return (
    <View style={styles.box}>
      <ActivityIndicator color={colors.primary} size="large" />
      <Text style={styles.message}>{STEP_MESSAGES[step] ?? STEP_MESSAGES.TEXT}</Text>
      <Text style={styles.hint}>보통 1~3분 정도 걸려요</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    alignItems: 'center',
    padding: 32,
    backgroundColor: colors.card,
    borderRadius: radius.xl,
    gap: 12,
    borderWidth: 1,
    borderColor: colors.border,
  },
  message: { fontSize: 15, color: colors.text, fontWeight: '600' },
  hint: { fontSize: 12, color: colors.textMuted },
});
