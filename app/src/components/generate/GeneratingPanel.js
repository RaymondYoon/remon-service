import React from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { colors, fonts, radius } from '../../theme';

const STEPS = [
  { key: 'TEXT', label: '이야기를 쓰고 있어요', icon: 'feather' },
  { key: 'IMAGE', label: '표지를 그리고 있어요', icon: 'image' },
];

/** 생성 진행 표시 (step: 'TEXT' | 'IMAGE') */
export default function GeneratingPanel({ step }) {
  const activeIndex = Math.max(0, STEPS.findIndex((s) => s.key === step));
  return (
    <View style={styles.box}>
      <Text style={styles.title}>한 편의 소설이 만들어지는 중</Text>
      {STEPS.map((s, index) => {
        const done = index < activeIndex;
        const active = index === activeIndex;
        return (
          <View key={s.key} style={styles.row}>
            <View style={[styles.icon, (done || active) && styles.iconOn]}>
              {active
                ? <ActivityIndicator color={colors.onPrimary} size="small" />
                : <Feather name={done ? 'check' : s.icon} size={15} color={done ? colors.onPrimary : colors.tabInactive} />}
            </View>
            <Text style={[styles.label, !done && !active && styles.labelOff]}>{s.label}</Text>
          </View>
        );
      })}
      <Text style={styles.hint}>보통 1~3분 정도 걸려요. 화면을 닫지 말고 기다려 주세요.</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    padding: 20,
    backgroundColor: colors.card,
    borderRadius: radius.xl,
    gap: 14,
    borderWidth: 1,
    borderColor: colors.primarySoftBorder,
  },
  title: { fontSize: 18, lineHeight: 26, fontFamily: fonts.serif, fontWeight: '700', color: colors.text },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  icon: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: colors.backgroundSubtle,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconOn: { backgroundColor: colors.primary },
  label: { fontSize: 14, color: colors.text, fontWeight: '600' },
  labelOff: { color: colors.tabInactive, fontWeight: '500' },
  hint: { fontSize: 12, lineHeight: 18, color: colors.textMuted },
});
