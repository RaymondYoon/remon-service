package com.remon.review.dto;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Size;
import lombok.Getter;
import lombok.NoArgsConstructor;

@Getter
@NoArgsConstructor
public class ReviewRequest {

    @Min(1)
    @Max(5)
    private int rating;

    @Size(max = 1000, message = "리뷰는 1000자 이하로 써 주세요.")
    private String content;
}
