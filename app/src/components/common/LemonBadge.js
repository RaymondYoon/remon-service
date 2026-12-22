import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { colors, radius } from '../../theme';

/** 레몬 잔량 배지 (헤더 오른쪽). lemon: { lemonCount, maxDaily, usedToday } */
export default function LemonBadge({ lemon, detail = false }) {
  if (!lemon) return null;
  return (
    <View style={styles.badge} accessibilityLabel={`레몬 ${lemon.lemonCount}개`}>
      <Text style={styles.emoji}>🍋</Text>
      <Text style={styles.text}>
        {lemon.unlimited ? '∞' : lemon.lemonCount}
        {detail && !lemon.unlimited && <Text style={styles.detail}>{`  오늘 ${lemon.usedToday}/${lemon.maxDaily}`}</Text>}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    height: 34,
    paddingHorizontal: 12,
    borderRadius: radius.pill,
    backgroundColor: colors.lemonSoft,
    borderWidth: 1,
    borderColor: colors.lemonBorder,
    marginBottom: 4,
  },
  emoji: { fontSize: 13 },
  text: { fontSize: 14, fontWeight: '800', color: colors.lemonText },
  detail: { fontSize: 12, fontWeight: '500', color: colors.lemonTextSub },
});
