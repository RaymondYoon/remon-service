import React from 'react';
import { StyleSheet, Text } from 'react-native';
import { colors, radius } from '../../theme';
import PressableScale from './PressableScale';

/** 선택 가능한 칩. 선택되면 차콜로 채워진다. shape: 'pill'(필터) | 'box'(옵션) */
export default function Chip({ label, active = false, onPress, shape = 'pill' }) {
  return (
    <PressableScale
      style={[styles.base, shape === 'pill' ? styles.pill : styles.box, active && styles.active]}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
    >
      <Text style={[styles.text, active && styles.textActive]}>{label}</Text>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  base: {
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pill: { height: 36, paddingHorizontal: 16 },
  box: { height: 38, paddingHorizontal: 15 },
  active: { backgroundColor: colors.text, borderColor: colors.text },
  text: { fontSize: 13, color: colors.textSecondary, fontWeight: '500' },
  textActive: { color: colors.textInverse, fontWeight: '700' },
});
