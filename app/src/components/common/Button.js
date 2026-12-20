import React from 'react';
import { ActivityIndicator, StyleSheet, Text, TouchableOpacity } from 'react-native';
import { colors, radius } from '../../theme';

const VARIANTS = {
  primary: { container: { backgroundColor: colors.primary }, text: { color: colors.white }, spinner: colors.white },
  soft: {
    container: { backgroundColor: colors.primarySoft, borderWidth: 1, borderColor: colors.primarySoftBorder },
    text: { color: colors.primary },
    spinner: colors.primary,
  },
  outline: {
    container: { borderWidth: 1, borderColor: colors.border },
    text: { color: colors.textMuted, fontWeight: '400' },
    spinner: colors.textMuted,
  },
  danger: {
    container: { backgroundColor: colors.dangerSoft, borderWidth: 1, borderColor: colors.dangerSoftBorder },
    text: { color: colors.danger },
    spinner: colors.danger,
  },
};

const SIZES = {
  sm: { container: { paddingVertical: 10, paddingHorizontal: 14, borderRadius: radius.md }, text: { fontSize: 13 } },
  md: { container: { paddingVertical: 14, paddingHorizontal: 16, borderRadius: radius.lg }, text: { fontSize: 15 } },
  lg: { container: { paddingVertical: 17, paddingHorizontal: 16, borderRadius: 14 }, text: { fontSize: 17, fontWeight: '800' } },
};

/** 공용 버튼. loading 이면 스피너를 보여주고 눌리지 않는다. */
export default function Button({
  title, onPress, variant = 'primary', size = 'md', loading = false, disabled = false, style,
}) {
  const v = VARIANTS[variant] ?? VARIANTS.primary;
  const s = SIZES[size] ?? SIZES.md;
  const inactive = disabled || loading;
  return (
    <TouchableOpacity
      style={[styles.base, s.container, v.container, inactive && styles.inactive, style]}
      onPress={onPress}
      disabled={inactive}
      activeOpacity={0.85}
      accessibilityRole="button"
    >
      {loading
        ? <ActivityIndicator color={v.spinner} size="small" />
        : <Text style={[styles.text, s.text, v.text]}>{title}</Text>}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  base: { alignItems: 'center', justifyContent: 'center' },
  inactive: { opacity: 0.55 },
  text: { fontWeight: '700' },
});
