import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { colors } from '../../theme';
import IconButton from './IconButton';

/** 스택 화면 상단 헤더 (뒤로가기 + 제목, 오른쪽 슬롯). 상단 SafeArea 는 화면 컨테이너에서 처리한다. */
export default function StackHeader({ title, onBack, right, align = 'center', transparent = false }) {
  return (
    <View style={[styles.header, transparent && styles.transparent]}>
      <View style={styles.side}>
        <IconButton icon="arrow-left" onPress={onBack} label="뒤로 가기" outline />
      </View>
      <Text style={[styles.title, { textAlign: align }]} numberOfLines={1}>{title}</Text>
      <View style={[styles.side, styles.right]}>{right}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    height: 56,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    gap: 12,
    backgroundColor: colors.background,
  },
  transparent: { backgroundColor: 'transparent' },
  side: { minWidth: 40 },
  right: { alignItems: 'flex-end' },
  title: { flex: 1, fontSize: 15, fontWeight: '700', color: colors.text },
});
