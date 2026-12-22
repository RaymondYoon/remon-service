import React from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import { colors, coverColors, fonts, radius } from '../../theme';

/**
 * 책 표지. 표지 이미지가 없으면 장르별 색 바탕에 제목을 적은 기본 표지를 보여준다 (웹 DefaultCover 와 같은 색).
 */
export default function BookCover({ uri, title, genre, width, height, style }) {
  const palette = coverColors[genre] ?? coverColors.default;
  const sized = width ? { width, height } : null;
  return (
    <View style={[styles.cover, sized, !uri && { backgroundColor: palette.bg }, style]}>
      {uri ? (
        <Image source={{ uri }} style={styles.image} resizeMode="cover" />
      ) : (
        <View style={styles.fallback}>
          <View style={[styles.rule, { backgroundColor: palette.ink }]} />
          <Text style={[styles.title, { color: palette.ink }]} numberOfLines={4}>
            {title || 'Remon'}
          </Text>
          {!!genre && <Text style={[styles.genre, { color: palette.ink }]}>{genre}</Text>}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  cover: { backgroundColor: colors.backgroundSubtle, overflow: 'hidden', borderRadius: radius.md },
  image: { width: '100%', height: '100%' },
  fallback: { flex: 1, padding: '10%', justifyContent: 'space-between' },
  rule: { width: 18, height: 2, opacity: 0.6 },
  title: { fontFamily: fonts.serif, fontWeight: '700', fontSize: 14, lineHeight: 20 },
  genre: { fontSize: 9, fontWeight: '700', letterSpacing: 1.2, opacity: 0.75 },
});
