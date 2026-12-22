package com.remon.book.dto;

import java.util.List;

/**
 * 커서 기반 목록 응답. nextCursor 는 최신순이면 마지막 책 id, 평점순/조회수순이면 지금까지 받은 개수.
 */
public record BookCursorResponse(List<BookSummaryResponse> books, Long nextCursor, boolean hasMore) {
}
