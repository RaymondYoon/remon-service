import React from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import { colors } from '../../theme';

/** 책 표지. 표지 이미지가 없으면 🍋 기본 표지를 보여준다. */
export default function BookCover({ uri, width, height, style }) {
  return (
    <View style={[styles.cover, { width, height }, style]}>
      {uri
        ? <Image source={{ uri }} style={styles.image} resizeMode="cover" />
        : <Text style={{ fontSize: Math.round(width * 0.44) }}>🍋</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  cover: {
    backgroundColor: colors.lemonSoft,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  image: { width: '100%', height: '100%' },
});
