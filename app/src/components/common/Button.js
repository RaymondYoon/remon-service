import React from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { colors, radius, shadow } from '../../theme';
import PressableScale from './PressableScale';

const VARIANTS = {
  primary: { container: { backgroundColor: colors.primary, ...shadow(2) }, text: { color: colors.onPrimary }, tint: colors.onPrimary },
  dark: { container: { backgroundColor: colors.text }, text: { color: colors.textInverse }, tint: colors.textInverse },
  soft: {
    container: { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.borderStrong },
    text: { color: colors.text },
    tint: colors.text,
  },
  outline: {
    container: { borderWidth: 1, borderColor: colors.border },
    text: { color: colors.textSecondary, fontWeight: '500' },
    tint: colors.textSecondary,
  },
  danger: {
    container: { backgroundColor: colors.dangerSoft, borderWidth: 1, borderColor: colors.dangerSoftBorder },
    text: { color: colors.danger },
    tint: colors.danger,
  },
};

const SIZES = {
  sm: { container: { height: 38, paddingHorizontal: 16 }, text: { fontSize: 13 }, icon: 15 },
  md: { container: { height: 48, paddingHorizontal: 20 }, text: { fontSize: 15 }, icon: 17 },
  lg: { container: { height: 56, paddingHorizontal: 24 }, text: { fontSize: 16 }, icon: 18 },
};

/** 공용 알약 버튼. icon 은 Feather 아이콘 이름. loading 이면 스피너를 보여주고 눌리지 않는다. */
export default function Button({
  title, onPress, variant = 'primary', size = 'md', icon, loading = false, disabled = false, style,
}) {
  const v = VARIANTS[variant] ?? VARIANTS.primary;
  const s = SIZES[size] ?? SIZES.md;
  const inactive = disabled || loading;
  return (
    <PressableScale
      style={[styles.base, s.container, v.container, inactive && styles.inactive, style]}
      onPress={onPress}
      disabled={inactive}
      accessibilityRole="button"
      accessibilityLabel={title}
    >
      {loading ? (
        <ActivityIndicator color={v.tint} size="small" />
      ) : (
        <View style={styles.content}>
          {!!icon && <Feather name={icon} size={s.icon} color={v.tint} />}
          <Text style={[styles.text, s.text, v.text]} numberOfLines={1}>{title}</Text>
        </View>
      )}
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  base: { alignItems: 'center', justifyContent: 'center', borderRadius: radius.pill },
  content: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  inactive: { opacity: 0.5 },
  text: { fontWeight: '700', letterSpacing: -0.2 },
});
