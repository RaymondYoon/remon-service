package com.remon.book.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;

/**
 * 목록용 책 응답 — 본문(content)을 제외해 목록 응답 크기를 줄인다.
 * 본문이 필요한 상세/읽기 화면은 GET /api/books/{id} 의 BookResponse 를 사용한다.
 * (JSON 필드명은 BookResponse 와 동일하게 유지)
 */
@Getter
@Builder
@AllArgsConstructor
public class BookSummaryResponse {
    private Long id;
    private String title;
    private String author;
    private String isbn;
    private String coverImageUrl;
    private String publishedDate;
    private double price;
    private String description;

    private boolean isAiGenerated;
    private String genre;
    private String tone;
    private String status;

    private boolean isPublic;
    /** 관리자가 비공개로 돌린 책인지 (내 책 목록, 관리자가 보는 작가 프로필에서 쓴다) */
    private boolean adminHidden;
    private Long publishedBy;
    private String authorNickname;
    private String authorAvatar;
    private Double averageRating;
    private Long reviewCount;
    /** 읽기 시작한 사람 수(다 읽은 사람 포함)와 다 읽은 사람 수 — 내 책 목록(/api/books/my)에서만 채운다 */
    private Long readerCount;
    private Long finishedCount;
    private Long viewCount;
    private long likeCount;
    /** 이어 쓰기: 앞 편 id (없으면 null) */
    private Long parentBookId;
    /** 앞 편 제목 — 앞 편이 공개·완성된 책일 때만 */
    private String parentTitle;
    /** 시리즈에서 몇 번째 편인지 (1부터) — 시리즈 모아 보기(/api/books/{id}/series/all)에서만 채운다 */
    @lombok.Setter
    private Integer episode;
}
