import React from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { colors, fonts, radius } from '../../theme';
import Button from './Button';

function IconBox({ icon }) {
  return (
    <View style={styles.iconBox}>
      <Feather name={icon} size={24} color={colors.textSecondary} />
    </View>
  );
}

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
      <IconBox icon="alert-circle" />
      <Text style={styles.title}>{message}</Text>
      {!!onAction && <Button title={actionLabel} onPress={onAction} size="sm" variant="dark" style={styles.action} />}
    </View>
  );
}

/** 빈 목록 안내 (icon 은 Feather 아이콘 이름) */
export function EmptyView({ icon = 'inbox', title, hint, actionLabel, onAction, style }) {
  return (
    <View style={[styles.empty, style]}>
      <IconBox icon={icon} />
      <Text style={styles.title}>{title}</Text>
      {!!hint && <Text style={styles.hint}>{hint}</Text>}
      {!!onAction && <Button title={actionLabel} onPress={onAction} size="sm" style={styles.action} />}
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
  empty: { alignItems: 'center', paddingTop: 64, paddingHorizontal: 24, gap: 10 },
  iconBox: {
    width: 60,
    height: 60,
    borderRadius: radius.lg,
    backgroundColor: colors.backgroundSubtle,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 6,
  },
  title: { fontSize: 18, lineHeight: 26, fontFamily: fonts.serif, fontWeight: '700', color: colors.text, textAlign: 'center' },
  hint: { fontSize: 13, lineHeight: 20, color: colors.textMuted, textAlign: 'center' },
  action: { marginTop: 8 },
});
