package com.remon.book.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;

@Getter
@Builder
@AllArgsConstructor
public class BookResponse {
    private Long id;
    private String title;
    private String author;
    private String isbn;
    private String coverImageUrl;
    private String publishedDate;
    private double price;
    private String description;

    // AI 생성 책 필드
    private String content;
    private boolean isAiGenerated;
    private String genre;
    private String tone;
    private String status;

    private boolean isPublic;
    /** 관리자가 비공개로 돌린 책인지 — 작가에게 알려 주는 용도 */
    private boolean adminHidden;
    private Long publishedBy;
    @lombok.Setter
    private String authorNickname;
    private String authorAvatar;
    private Double averageRating;
    private Long viewCount;
    private long likeCount;
    /** 지금 보는 사람이 좋아요를 눌렀는지 (비로그인은 false) */
    @lombok.Setter
    private boolean likedByMe;

    // 이어 쓰기: 앞 편 (없으면 null)
    @lombok.Setter
    private Long parentBookId;
    @lombok.Setter
    private String parentTitle;
}
