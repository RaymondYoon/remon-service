import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { colors, HIT_SLOP, shadow } from '../../theme';

/** 스택 화면 상단 헤더 (뒤로가기 + 제목, 오른쪽 슬롯). 상단 SafeArea 는 화면 컨테이너에서 처리한다. */
export default function StackHeader({ title, onBack, right, align = 'center' }) {
  return (
    <View style={styles.header}>
      <TouchableOpacity
        onPress={onBack}
        hitSlop={HIT_SLOP}
        style={styles.side}
        accessibilityRole="button"
        accessibilityLabel="뒤로 가기"
      >
        <Text style={styles.backArrow}>←</Text>
      </TouchableOpacity>
      <Text style={[styles.title, { textAlign: align }]} numberOfLines={1}>{title}</Text>
      <View style={[styles.side, styles.right]}>{right}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    height: 52,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    gap: 8,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    backgroundColor: colors.background,
    ...shadow(1),
  },
  side: { minWidth: 32 },
  right: { alignItems: 'flex-end' },
  backArrow: { fontSize: 22, color: colors.primary, fontWeight: '700' },
  title: { flex: 1, fontSize: 16, fontWeight: '700', color: colors.text },
});
