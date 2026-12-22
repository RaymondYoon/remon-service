import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { colors } from '../../theme';

/** 생성 폼의 한 항목 (라벨 + 안내 + 내용) */
export default function Section({ label, hint, children }) {
  return (
    <View style={styles.section}>
      <View style={styles.head}>
        <Text style={styles.label}>{label}</Text>
        {!!hint && <Text style={styles.hint}>{hint}</Text>}
      </View>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: 10 },
  head: { flexDirection: 'row', alignItems: 'baseline', gap: 8 },
  label: { fontSize: 14, fontWeight: '700', color: colors.text },
  hint: { fontSize: 12, color: colors.textMuted },
});
