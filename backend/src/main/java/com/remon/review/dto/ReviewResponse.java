package com.remon.review.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;

@Getter
@Builder
@AllArgsConstructor
public class ReviewResponse {
    private Long id;
    private Long bookId;
    private Long userId;
    private String nickname;
    private String avatar;
    private int rating;
    private String content;
    private String createdAt;
    /** 이 리뷰를 쓰고 보너스 레몬을 받았는지 (작성 응답에서만 true 가 될 수 있다) */
    private boolean lemonRewarded;
}
