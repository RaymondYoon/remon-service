import React from 'react';
import { StyleSheet, View } from 'react-native';
import Chip from '../common/Chip';
import Section from './Section';

/**
 * 단일 선택 옵션 묶음.
 * @param options     [{ value, label }]
 * @param allowClear  true 면 선택된 칩을 다시 눌러 해제할 수 있다 (onSelect(null))
 */
export default function OptionGroup({ label, hint, options, selected, onSelect, allowClear = false }) {
  return (
    <Section label={label} hint={hint}>
      <View style={styles.row}>
        {options.map((option) => {
          const active = selected === option.value;
          return (
            <Chip
              key={option.value}
              shape="box"
              label={option.label}
              active={active}
              onPress={() => onSelect(active && allowClear ? null : option.value)}
            />
          );
        })}
      </View>
    </Section>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
});
