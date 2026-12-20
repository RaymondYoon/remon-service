import React from 'react';
import { StyleSheet, Text, TouchableOpacity } from 'react-native';
import { colors, radius } from '../../theme';

/** 선택 가능한 칩. shape: 'pill'(필터) | 'box'(옵션) */
export default function Chip({ label, active = false, onPress, shape = 'pill' }) {
  return (
    <TouchableOpacity
      style={[styles.base, shape === 'pill' ? styles.pill : styles.box, active && styles.active]}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
    >
      <Text style={[styles.text, active && styles.textActive]}>{label}</Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  base: {
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pill: { height: 32, paddingHorizontal: 14, borderRadius: radius.pill },
  box: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: radius.md },
  active: { backgroundColor: colors.primary, borderColor: colors.primary },
  text: { fontSize: 13, color: colors.textMuted },
  textActive: { color: colors.white, fontWeight: '700' },
});
