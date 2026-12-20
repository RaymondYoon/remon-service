import React from 'react';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { getBookById } from '../api/bookApi';
import { ErrorView, LoadingView } from '../components/common/StateViews';
import BookReader from '../components/read/BookReader';
import useAsyncData from '../hooks/useAsyncData';

/**
 * 책 읽기 화면. route.params: { bookId, initialPage? }
 * 책을 불러온 뒤 뷰어(BookReader)에 넘긴다.
 */
export default function ReadScreen({ route, navigation }) {
  const { bookId, initialPage = 0 } = route.params ?? {};
  const insets = useSafeAreaInsets();
  const { data: book, loading, error } = useAsyncData(
    () => getBookById(bookId).then((res) => res.data),
    [bookId],
    { errorMessage: '책을 불러오지 못했습니다.' },
  );

  if (loading) return <LoadingView message="불러오는 중..." style={{ paddingTop: insets.top }} />;
  if (error || !book) {
    return (
      <ErrorView
        message={error ?? '책을 찾을 수 없습니다.'}
        actionLabel="돌아가기"
        onAction={() => navigation.goBack()}
        style={{ paddingTop: insets.top }}
      />
    );
  }
  return <BookReader book={book} initialPage={initialPage} onBack={() => navigation.goBack()} />;
}
