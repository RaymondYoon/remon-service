import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { colors, fonts, radius } from '../../theme';

/** 생성 폼의 단계 카드 ("01 이야기의 씨앗" 처럼 번호 + 명조 제목) */
export default function StepCard({ step, title, children }) {
  return (
    <View style={styles.card}>
      <View style={styles.head}>
        <Text style={styles.step}>{step}</Text>
        <Text style={styles.title}>{title}</Text>
      </View>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.card,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 18,
    gap: 20,
  },
  head: { flexDirection: 'row', alignItems: 'baseline', gap: 10 },
  step: { fontSize: 12, fontWeight: '800', letterSpacing: 1, color: colors.primary },
  title: { fontSize: 19, lineHeight: 27, fontFamily: fonts.serif, fontWeight: '700', color: colors.text },
});
