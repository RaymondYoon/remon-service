import React from 'react';
import { StyleSheet } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { colors, HIT_SLOP } from '../../theme';
import PressableScale from './PressableScale';

/** 둥근 아이콘 버튼 (Feather 아이콘 이름). outline 이면 테두리가 있는 흰 버튼. */
export default function IconButton({ icon, onPress, label, size = 40, outline = false, color = colors.text, disabled, style }) {
  return (
    <PressableScale
      style={[
        styles.base,
        { width: size, height: size, borderRadius: size / 2 },
        outline && styles.outline,
        disabled && styles.disabled,
        style,
      ]}
      onPress={onPress}
      disabled={disabled}
      hitSlop={HIT_SLOP}
      scaleTo={0.9}
      accessibilityRole="button"
      accessibilityLabel={label}
    >
      <Feather name={icon} size={Math.round(size * 0.46)} color={color} />
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  base: { alignItems: 'center', justifyContent: 'center' },
  outline: { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border },
  disabled: { opacity: 0.35 },
});
