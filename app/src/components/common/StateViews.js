import React from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { colors } from '../../theme';
import Button from './Button';

/** 화면 전체 로딩 */
export function LoadingView({ message, style }) {
  return (
    <View style={[styles.centered, style]}>
      <ActivityIndicator color={colors.primary} size="large" />
      {!!message && <Text style={styles.hint}>{message}</Text>}
    </View>
  );
}

/** 오류 안내 + 선택적 액션 버튼 (다시 시도 / 돌아가기) */
export function ErrorView({ message, actionLabel = '다시 시도', onAction, style }) {
  return (
    <View style={[styles.centered, style]}>
      <Text style={styles.emoji}>😥</Text>
      <Text style={styles.errorText}>{message}</Text>
      {!!onAction && <Button title={actionLabel} onPress={onAction} size="sm" style={styles.action} />}
    </View>
  );
}

/** 빈 목록 안내 */
export function EmptyView({ emoji, title, hint, style }) {
  return (
    <View style={[styles.empty, style]}>
      {!!emoji && <Text style={styles.emoji}>{emoji}</Text>}
      <Text style={styles.emptyTitle}>{title}</Text>
      {!!hint && <Text style={styles.hint}>{hint}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.background,
    padding: 24,
    gap: 12,
  },
  empty: { alignItems: 'center', paddingTop: 72, paddingHorizontal: 24, gap: 8 },
  emoji: { fontSize: 44 },
  emptyTitle: { fontSize: 16, fontWeight: '600', color: colors.text, textAlign: 'center' },
  hint: { fontSize: 13, color: colors.textMuted, textAlign: 'center' },
  errorText: { fontSize: 15, color: colors.danger, textAlign: 'center' },
  action: { marginTop: 4, paddingHorizontal: 24 },
});
