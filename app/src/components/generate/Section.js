import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { colors } from '../../theme';

/** 생성 폼의 한 구역 (라벨 + 내용) */
export default function Section({ label, children }) {
  return (
    <View style={styles.section}>
      <Text style={styles.label}>{label}</Text>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { marginBottom: 20 },
  label: { fontSize: 14, fontWeight: '700', color: colors.text, marginBottom: 10 },
});
