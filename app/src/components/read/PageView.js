import React from 'react';
import { Animated, StyleSheet, Text, View } from 'react-native';
import { colors } from '../../theme';
import { READER_LAYOUT, splitParagraphs } from '../../utils/paginate';

const PARAGRAPH_INDENT = '  ';

/** 책 한 페이지 (문단별 들여쓰기 + 문단 간격). style 로 슬라이드 transform 을 받는다. */
function PageView({ text, style }) {
  const paragraphs = splitParagraphs(text);
  return (
    <Animated.View style={[styles.page, style]}>
      <View style={styles.content}>
        {paragraphs.map((paragraph, index) => (
          <Text
            // 한 페이지 안에서 문단 순서는 바뀌지 않는다
            key={index}
            style={[styles.text, index < paragraphs.length - 1 && styles.paragraphGap]}
          >
            {PARAGRAPH_INDENT}{paragraph}
          </Text>
        ))}
      </View>
    </Animated.View>
  );
}

export default React.memo(PageView);

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.paper },
  content: {
    flex: 1,
    paddingHorizontal: READER_LAYOUT.horizontalPadding,
    paddingTop: 24,
    paddingBottom: 8,
  },
  text: {
    fontSize: READER_LAYOUT.fontSize,
    lineHeight: READER_LAYOUT.lineHeight,
    color: colors.text,
    letterSpacing: 0.2,
  },
  paragraphGap: { marginBottom: 16 },
});
