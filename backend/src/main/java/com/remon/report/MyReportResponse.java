package com.remon.report;

/** 내가 한 신고 한 줄 — 대상이 지워졌으면 제목·작가가 null */
public record MyReportResponse(
        Long id,
        String targetType,
        Long bookId,          // 대상이 있는 책 (리뷰면 그 리뷰가 달린 책)
        String targetTitle,
        String targetExcerpt, // 리뷰 내용 발췌 (책이면 null)
        String targetAuthor,  // 책 작가 / 리뷰 쓴 사람
        Long targetAuthorId,
        String reason,
        String status,        // OPEN(확인 중) / RESOLVED(처리됨)
        String createdAt) {
}
