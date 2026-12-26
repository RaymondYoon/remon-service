package com.remon.book.dto;

/** 표지 다시 만들기 진행 상태 — status: IDLE / RUNNING / DONE / FAILED */
public record CoverStatusResponse(String status, String coverImageUrl) {
}
