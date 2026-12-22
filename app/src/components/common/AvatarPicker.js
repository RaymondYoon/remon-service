import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { colors } from '../../theme';
import Avatar, { AVATARS } from './Avatar';
import PressableScale from './PressableScale';

const SIZE = 52;

/** 프로필 캐릭터 고르기 — 누르면 onSelect(key) */
export default function AvatarPicker({ selected, onSelect, disabled = false }) {
  return (
    <View style={styles.grid}>
      {AVATARS.map((avatar) => {
        const active = avatar.key === selected;
        return (
          <PressableScale
            key={avatar.key}
            style={styles.option}
            onPress={() => onSelect(avatar.key)}
            disabled={disabled}
            accessibilityRole="button"
            accessibilityLabel={avatar.label}
            accessibilityState={{ selected: active }}
          >
            <View style={[styles.ring, active && styles.ringActive]}>
              <Avatar name={avatar.key} size={SIZE} />
            </View>
            <Text style={[styles.label, active && styles.labelActive]} numberOfLines={1}>{avatar.label}</Text>
          </PressableScale>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 12 },
  option: { width: '25%', alignItems: 'center', gap: 4 },
  ring: { padding: 3, borderRadius: (SIZE + 10) / 2, borderWidth: 2, borderColor: 'transparent' },
  ringActive: { borderColor: colors.text },
  label: { fontSize: 11, color: colors.textMuted },
  labelActive: { color: colors.text, fontWeight: '700' },
});
