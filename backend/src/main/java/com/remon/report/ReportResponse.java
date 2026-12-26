package com.remon.report;

/** 관리자 신고 목록 한 줄 — 대상이 무엇인지 바로 알 수 있게 제목·발췌를 함께 준다 */
public record ReportResponse(
        Long id,
        String targetType,
        Long targetId,
        Long bookId,          // 대상이 있는 책 (리뷰면 그 리뷰가 달린 책)
        String targetTitle,   // 책 제목
        String targetExcerpt, // 리뷰 내용 발췌 (책이면 null)
        String targetAuthor,  // 책 작가 / 리뷰 쓴 사람
        String reason,
        String detail,
        String reporterNickname,
        long reportCount,     // 같은 대상에 들어온 처리 전 신고 수
        boolean hidden,       // 신고가 쌓여 목록에서 가려진 책인지

        String createdAt) {
}
