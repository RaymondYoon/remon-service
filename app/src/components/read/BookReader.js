import React, { useCallback, useMemo } from 'react';
import { StyleSheet, Text, TouchableOpacity, useWindowDimensions, View } from 'react-native';
import { PanGestureHandler, State } from 'react-native-gesture-handler';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import usePageTurn from '../../hooks/usePageTurn';
import useReadingProgress from '../../hooks/useReadingProgress';
import { colors } from '../../theme';
import { estimateCharsPerPage, paginate } from '../../utils/paginate';
import StackHeader from '../common/StackHeader';
import { EmptyView } from '../common/StateViews';
import PageView from './PageView';

const SWIPE_DISTANCE = 40;
const SWIPE_VELOCITY = 400;

const HEADER_HEIGHT = 52;
const PROGRESS_HEIGHT = 4;
const FOOTER_HEIGHT = 36;
const PAGE_VERTICAL_PADDING = 32;
const CHROME_HEIGHT = HEADER_HEIGHT + PROGRESS_HEIGHT + FOOTER_HEIGHT + PAGE_VERTICAL_PADDING;

/**
 * 책 뷰어: 화면 크기에 맞춰 본문을 페이지로 나누고, 스와이프/좌우 탭으로 넘긴다.
 * 읽은 위치는 서재에 자동 저장된다.
 */
export default function BookReader({ book, initialPage = 0, onBack }) {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const pageHeight = height - insets.top - insets.bottom - CHROME_HEIGHT;

  const pages = useMemo(
    () => paginate(book.content, estimateCharsPerPage(width, pageHeight)),
    [book.content, width, pageHeight],
  );
  const pageCount = pages.length;

  const reportPage = useReadingProgress(book.id);
  const handlePageChange = useCallback(
    (page) => reportPage(page, pageCount),
    [reportPage, pageCount],
  );

  const { currentPage, incomingPage, currentAnim, incomingAnim, turn } = usePageTurn({
    pageCount,
    width,
    initialPage,
    onPageChange: handlePageChange,
  });

  const handleGesture = useCallback(({ nativeEvent }) => {
    if (nativeEvent.state !== State.END) return;
    const { translationX, velocityX } = nativeEvent;
    if (translationX < -SWIPE_DISTANCE || velocityX < -SWIPE_VELOCITY) turn('next');
    else if (translationX > SWIPE_DISTANCE || velocityX > SWIPE_VELOCITY) turn('prev');
  }, [turn]);

  const pageLabel = pageCount > 0 ? `${currentPage + 1} / ${pageCount}` : '';
  const progress = pageCount > 0 ? (currentPage + 1) / pageCount : 0;

  return (
    <View style={[styles.container, { paddingTop: insets.top, paddingBottom: insets.bottom }]}>
      <StackHeader
        title={book.title}
        align="left"
        onBack={onBack}
        right={<Text style={styles.pageLabel}>{pageLabel}</Text>}
      />

      <View style={styles.progressTrack}>
        <View style={[styles.progressFill, { width: `${progress * 100}%` }]} />
      </View>

      {pageCount === 0 ? (
        <EmptyView emoji="📄" title="본문이 없습니다." style={styles.empty} />
      ) : (
        <PanGestureHandler
          onHandlerStateChange={handleGesture}
          activeOffsetX={[-12, 12]}
          failOffsetY={[-20, 20]}
        >
          <View style={styles.pageArea}>
            <PageView
              text={pages[currentPage]}
              style={{ transform: [{ translateX: currentAnim }] }}
            />
            {/* 넘기는 동안에만 새 페이지를 겹쳐서 슬라이드 인 */}
            {incomingPage !== null && (
              <PageView
                text={pages[incomingPage]}
                style={[StyleSheet.absoluteFillObject, { transform: [{ translateX: incomingAnim }] }]}
              />
            )}
            <TouchableOpacity
              style={[styles.tapZone, styles.tapLeft]}
              onPress={() => turn('prev')}
              activeOpacity={1}
              accessibilityLabel="이전 페이지"
            />
            <TouchableOpacity
              style={[styles.tapZone, styles.tapRight]}
              onPress={() => turn('next')}
              activeOpacity={1}
              accessibilityLabel="다음 페이지"
            />
          </View>
        </PanGestureHandler>
      )}

      <View style={styles.footer}>
        <Text style={styles.pageLabel}>{pageLabel}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.paper },
  progressTrack: { height: PROGRESS_HEIGHT, backgroundColor: colors.border },
  progressFill: { height: PROGRESS_HEIGHT, backgroundColor: colors.primary },
  pageArea: { flex: 1, overflow: 'hidden' },
  empty: { flex: 1 },
  tapZone: { position: 'absolute', top: 0, bottom: 0, width: '20%' },
  tapLeft: { left: 0 },
  tapRight: { right: 0 },
  footer: {
    height: FOOTER_HEIGHT,
    alignItems: 'center',
    justifyContent: 'center',
    borderTopWidth: 1,
    borderTopColor: colors.border,
    backgroundColor: colors.card,
  },
  pageLabel: { color: colors.textMuted, fontSize: 12, fontWeight: '500' },
});
