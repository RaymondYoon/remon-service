package com.remon.admin;

/** 관리자 화면 첫 줄에 보여 주는 숫자 모음 */
public record AdminStatsResponse(
        long users,
        long newUsersToday,
        long newUsersWeek,
        long books,
        long booksToday,
        long failedToday,      // 오늘 만들다 실패한 책
        long generating,       // 지금 만드는 중인 책
        long openReports,      // 처리 전 신고
        long hiddenBooks,      // 신고가 쌓여 가려진 책
        long reviews,
        long likes) {
}
