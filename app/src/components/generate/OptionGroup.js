import React from 'react';
import { StyleSheet, View } from 'react-native';
import Chip from '../common/Chip';
import Section from './Section';

/**
 * 옵션 묶음 (단일 / 다중 선택).
 * @param options     [{ value, label }]
 * @param allowClear  단일 선택에서 true 면 선택된 칩을 다시 눌러 해제할 수 있다 (onSelect(null))
 * @param multiple    true 면 selected 는 배열, onSelect(다음 배열) — max 개까지 고를 수 있다
 * @param min         다중 선택에서 최소로 남겨 둘 개수
 */
export default function OptionGroup({
  label, hint, options, selected, onSelect, allowClear = false, multiple = false, max = Infinity, min = 0,
}) {
  const toggle = (value, active) => {
    if (!multiple) {
      onSelect(active && allowClear ? null : value);
      return;
    }
    if (active) {
      if (selected.length > min) onSelect(selected.filter((v) => v !== value));
    } else if (selected.length < max) {
      onSelect([...selected, value]);
    }
  };

  return (
    <Section label={label} hint={hint}>
      <View style={styles.row}>
        {options.map((option) => {
          const active = multiple ? selected.includes(option.value) : selected === option.value;
          return (
            <Chip
              key={option.value}
              shape="box"
              label={option.label}
              active={active}
              onPress={() => toggle(option.value, active)}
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
