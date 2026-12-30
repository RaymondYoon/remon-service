package com.remon.admin;

/** 관리자가 비공개로 돌린 책 한 줄 */
public record AdminHiddenBookResponse(Long id, String title, String author) {
}
