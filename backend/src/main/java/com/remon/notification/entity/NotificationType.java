package com.remon.notification.entity;

public enum NotificationType {
    REVIEW, FOLLOW, LIKE, BOOK_GENERATED, SEQUEL, NEW_BOOK, REVIEW_REPLY,
    /** 관리자가 내 책을 비공개로 돌렸거나 다시 공개했다 */
    ADMIN_NOTICE
}
