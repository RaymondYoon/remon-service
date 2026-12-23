package com.remon.book.dto;

import jakarta.validation.constraints.Size;

/**
 * 내 책 수정 요청 — 보낸 값만 바꾼다 (null 인 항목은 그대로 둔다).
 */
public record UpdateBookRequest(
        @Size(min = 1, max = 100, message = "제목은 1~100자로 입력해 주세요.") String title,
        @Size(min = 1, max = 30000, message = "본문은 3만 자까지 쓸 수 있어요.") String content,
        Boolean isPublic) {
}
