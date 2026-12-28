package com.remon.review.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

/** 작가가 리뷰에 다는 답글 */
public record ReviewReplyRequest(
        @NotBlank(message = "답글을 입력해 주세요.")
        @Size(max = 500, message = "답글은 500자 이하로 써 주세요.")
        String content) {
}
