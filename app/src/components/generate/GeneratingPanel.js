import React, { useRef } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { colors, fonts, radius } from '../../theme';

const STEPS = [
  { key: 'TEXT', label: '이야기를 쓰고 있어요', icon: 'feather' },
  { key: 'REVISE', label: '이야기를 더 풍성하게 다듬고 있어요', icon: 'edit-3', optional: true },
  { key: 'IMAGE', label: '표지를 그리고 있어요', icon: 'image' },
];

/** 써지고 있는 본문 — 새 글이 오면 맨 아래로 따라 내려간다 */
function LiveText({ title, text }) {
  const scroll = useRef(null);
  return (
    <View style={styles.live}>
      {!!title && <Text style={styles.liveTitle} numberOfLines={2}>{title}</Text>}
      <ScrollView
        ref={scroll}
        style={styles.liveScroll}
        nestedScrollEnabled
        showsVerticalScrollIndicator={false}
        onContentSizeChange={() => scroll.current?.scrollToEnd({ animated: true })}
      >
        <Text style={styles.liveText}>{text}</Text>
      </ScrollView>
    </View>
  );
}

/** 생성 진행 표시 (step: 'TEXT' | 'REVISE' | 'IMAGE', live: { title, text } 실시간 본문) */
export default function GeneratingPanel({ step, live }) {
  // 다듬기(REVISE)는 분량이 모자랄 때만 거치므로 그때만 보여 준다
  const steps = STEPS.filter((s) => !s.optional || s.key === step);
  const activeIndex = Math.max(0, steps.findIndex((s) => s.key === step));
  const hasLive = !!live && (!!live.title || !!live.text);
  return (
    <View style={styles.box}>
      <Text style={styles.title}>한 편의 소설이 만들어지는 중</Text>
      {steps.map((s, index) => {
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
      {hasLive && <LiveText title={live.title} text={live.text} />}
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
  live: {
    backgroundColor: colors.paper,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 16,
    gap: 10,
  },
  liveTitle: { fontSize: 17, lineHeight: 25, fontFamily: fonts.serif, fontWeight: '700', color: colors.text },
  liveScroll: { maxHeight: 260 },
  liveText: { fontSize: 15, lineHeight: 26, fontFamily: fonts.serif, color: colors.textSecondary },
});
