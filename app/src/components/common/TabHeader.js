import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, fonts } from '../../theme';

/** 탭 화면 상단 헤더: 작은 영문 라벨(eyebrow) + 명조 제목 + 설명, 오른쪽 슬롯 */
export default function TabHeader({ eyebrow, title, sub, right }) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.header, { paddingTop: insets.top + 14 }]}>
      <View style={styles.left}>
        {!!eyebrow && <Text style={styles.eyebrow}>{eyebrow}</Text>}
        <Text style={styles.title} numberOfLines={1}>{title}</Text>
        {!!sub && <Text style={styles.sub} numberOfLines={1}>{sub}</Text>}
      </View>
      {right}
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    paddingHorizontal: 20,
    paddingBottom: 12,
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: 12,
    backgroundColor: colors.background,
  },
  left: { flex: 1, gap: 2 },
  eyebrow: { fontSize: 11, fontWeight: '700', letterSpacing: 1.6, color: colors.primary },
  title: { fontSize: 28, lineHeight: 38, fontFamily: fonts.serif, fontWeight: '700', color: colors.text },
  sub: { fontSize: 13, color: colors.textMuted },
});
