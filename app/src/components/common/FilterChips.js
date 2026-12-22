import React from 'react';
import { ScrollView, StyleSheet } from 'react-native';
import Chip from './Chip';

/**
 * 가로 스크롤 단일 선택 필터.
 * @param options [{ value, label }]
 */
export default function FilterChips({ options, selected, onSelect, style }) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      style={[styles.scroll, style]}
      contentContainerStyle={styles.content}
    >
      {options.map((option) => (
        <Chip
          key={option.value}
          label={option.label}
          active={selected === option.value}
          onPress={() => onSelect(option.value)}
        />
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: { flexGrow: 0, flexShrink: 0, minHeight: 56 },
  content: { paddingHorizontal: 20, paddingVertical: 10, gap: 8, alignItems: 'center' },
});
