import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, useWindowDimensions, View } from 'react-native';
import { PanGestureHandler, State } from 'react-native-gesture-handler';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import usePageTurn from '../../hooks/usePageTurn';
import useReadingProgress from '../../hooks/useReadingProgress';
import { colors, radius } from '../../theme';
import { estimateCharsPerPage, paginate, readerLayout } from '../../utils/paginate';
import {
  DEFAULT_READER_FONT_SIZE, loadReaderFontSize, READER_FONT_SIZES, saveReaderFontSize,
} from '../../utils/readerPrefs';
import IconButton from '../common/IconButton';
import StackHeader from '../common/StackHeader';
import { EmptyView } from '../common/StateViews';
import PageView from './PageView';

const SWIPE_DISTANCE = 40;
const SWIPE_VELOCITY = 400;

const HEADER_HEIGHT = 56;
const PROGRESS_HEIGHT = 3;
const FOOTER_HEIGHT = 40;
const PAGE_VERTICAL_PADDING = 28;
const CHROME_HEIGHT = HEADER_HEIGHT + PROGRESS_HEIGHT + FOOTER_HEIGHT + PAGE_VERTICAL_PADDING;

/** 글자 크기 조절 알약 (가- 16 가+) */
function FontSizeControl({ fontSize, onChange }) {
  const index = READER_FONT_SIZES.indexOf(fontSize);
  return (
    <View style={styles.fontControl}>
      <IconButton
        icon="minus"
        size={30}
        label="글자 작게"
        disabled={index <= 0}
        onPress={() => onChange(READER_FONT_SIZES[index - 1])}
      />
      <Text style={styles.fontLabel}>가 {fontSize}</Text>
      <IconButton
        icon="plus"
        size={30}
        label="글자 크게"
        disabled={index >= READER_FONT_SIZES.length - 1}
        onPress={() => onChange(READER_FONT_SIZES[index + 1])}
      />
    </View>
  );
}

/** 분할된 페이지를 스와이프/좌우 탭으로 넘기는 영역. 글자 크기가 바뀌면 새로 마운트된다. */
function ReaderPages({ pages, layout, width, initialPage, onPageChange }) {
  const pageCount = pages.length;
  const { currentPage, incomingPage, currentAnim, incomingAnim, turn } = usePageTurn({
    pageCount,
    width,
    initialPage,
    onPageChange,
  });

  const handleGesture = useCallback(({ nativeEvent }) => {
    if (nativeEvent.state !== State.END) return;
    const { translationX, velocityX } = nativeEvent;
    if (translationX < -SWIPE_DISTANCE || velocityX < -SWIPE_VELOCITY) turn('next');
    else if (translationX > SWIPE_DISTANCE || velocityX > SWIPE_VELOCITY) turn('prev');
  }, [turn]);

  const progress = (currentPage + 1) / pageCount;

  return (
    <>
      <View style={styles.progressTrack}>
        <View style={[styles.progressFill, { width: `${progress * 100}%` }]} />
      </View>
      <PanGestureHandler
        onHandlerStateChange={handleGesture}
        activeOffsetX={[-12, 12]}
        failOffsetY={[-20, 20]}
      >
        <View style={styles.pageArea}>
          <PageView
            text={pages[currentPage]}
            fontSize={layout.fontSize}
            lineHeight={layout.lineHeight}
            style={{ transform: [{ translateX: currentAnim }] }}
          />
          {/* 넘기는 동안에만 새 페이지를 겹쳐서 슬라이드 인 */}
          {incomingPage !== null && (
            <PageView
              text={pages[incomingPage]}
              fontSize={layout.fontSize}
              lineHeight={layout.lineHeight}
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
      <View style={styles.footer}>
        <Text style={styles.pageLabel}>
          <Text style={styles.pageCurrent}>{currentPage + 1}</Text> / {pageCount}
        </Text>
      </View>
    </>
  );
}

/**
 * 책 뷰어: 화면 크기·글자 크기에 맞춰 본문을 페이지로 나누고, 스와이프/좌우 탭으로 넘긴다.
 * 읽은 위치는 서재에 자동 저장된다.
 */
export default function BookReader({ book, initialPage = 0, onBack }) {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const pageHeight = height - insets.top - insets.bottom - CHROME_HEIGHT;

  // null = 저장된 글자 크기를 아직 읽는 중 (읽기 전에 분할하면 시작 페이지가 어긋난다)
  const [fontSize, setFontSize] = useState(null);
  useEffect(() => {
    let active = true;
    loadReaderFontSize().then((size) => { if (active) setFontSize(size); });
    return () => { active = false; };
  }, []);

  const layout = useMemo(() => readerLayout(fontSize ?? DEFAULT_READER_FONT_SIZE), [fontSize]);
  const pages = useMemo(
    () => paginate(book.content, estimateCharsPerPage(width, pageHeight, layout)),
    [book.content, width, pageHeight, layout],
  );
  const pageCount = pages.length;

  // 글자 크기를 바꾸면 페이지 수가 달라지므로, 읽던 위치를 진행률로 기억했다가 옮긴다
  const startPage = useRef(initialPage);
  const currentPageRef = useRef(initialPage);

  const reportPage = useReadingProgress(book.id);
  const handlePageChange = useCallback((page) => {
    currentPageRef.current = page;
    reportPage(page, pageCount);
  }, [reportPage, pageCount]);

  const changeFontSize = (size) => {
    if (!size || size === fontSize) return;
    const ratio = pageCount > 1 ? currentPageRef.current / (pageCount - 1) : 0;
    const nextCount = paginate(
      book.content, estimateCharsPerPage(width, pageHeight, readerLayout(size)),
    ).length;
    startPage.current = Math.round(ratio * Math.max(0, nextCount - 1));
    currentPageRef.current = startPage.current;
    setFontSize(size);
    saveReaderFontSize(size);
  };

  const ready = fontSize !== null;

  return (
    <View style={[styles.container, { paddingTop: insets.top, paddingBottom: insets.bottom }]}>
      <StackHeader
        title={book.title}
        align="left"
        transparent
        onBack={onBack}
        right={ready && <FontSizeControl fontSize={fontSize} onChange={changeFontSize} />}
      />
      {ready && pageCount === 0 && <EmptyView icon="file-text" title="본문이 없습니다." style={styles.empty} />}
      {ready && pageCount > 0 && (
        <ReaderPages
          key={fontSize}
          pages={pages}
          layout={layout}
          width={width}
          initialPage={startPage.current}
          onPageChange={handlePageChange}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.paper },
  fontControl: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    height: 38,
    paddingHorizontal: 4,
    borderRadius: radius.pill,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
  },
  fontLabel: { fontSize: 12, fontWeight: '700', color: colors.textSecondary, minWidth: 38, textAlign: 'center' },
  progressTrack: { height: PROGRESS_HEIGHT, backgroundColor: colors.border, marginHorizontal: 20, borderRadius: 2, overflow: 'hidden' },
  progressFill: { height: PROGRESS_HEIGHT, backgroundColor: colors.primary, borderRadius: 2 },
  pageArea: { flex: 1, overflow: 'hidden' },
  empty: { flex: 1 },
  tapZone: { position: 'absolute', top: 0, bottom: 0, width: '20%' },
  tapLeft: { left: 0 },
  tapRight: { right: 0 },
  footer: { height: FOOTER_HEIGHT, alignItems: 'center', justifyContent: 'center' },
  pageLabel: { color: colors.textMuted, fontSize: 12, fontWeight: '500' },
  pageCurrent: { color: colors.text, fontWeight: '800' },
});
