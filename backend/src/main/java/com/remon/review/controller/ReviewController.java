package com.remon.review.controller;

import com.remon.review.dto.ReviewReplyRequest;
import com.remon.review.dto.ReviewRequest;
import com.remon.review.dto.ReviewResponse;
import com.remon.review.service.ReviewService;
import com.remon.security.CurrentUser;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/books/{bookId}/reviews")
public class ReviewController {

    private final ReviewService reviewService;

    public ReviewController(ReviewService reviewService) {
        this.reviewService = reviewService;
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public ReviewResponse createReview(@PathVariable Long bookId,
                                       @Valid @RequestBody ReviewRequest request,
                                       Authentication authentication) {
        return reviewService.createReview(authentication.getName(), bookId, request);
    }

    @GetMapping
    public List<ReviewResponse> getReviews(@PathVariable Long bookId, Authentication authentication) {
        return reviewService.getReviews(bookId, CurrentUser.emailOrNull(authentication));
    }

    /** 작가의 답글 쓰기·고치기 — 이 책을 만든 사람만 */
    @PutMapping("/{reviewId}/reply")
    public ReviewResponse replyToReview(@PathVariable Long bookId,
                                        @PathVariable Long reviewId,
                                        @Valid @RequestBody ReviewReplyRequest request,
                                        Authentication authentication) {
        return reviewService.replyToReview(authentication.getName(), bookId, reviewId, request.content());
    }

    @DeleteMapping("/{reviewId}/reply")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteReply(@PathVariable Long bookId,
                            @PathVariable Long reviewId,
                            Authentication authentication) {
        reviewService.deleteReply(authentication.getName(), bookId, reviewId);
    }

    @DeleteMapping("/{reviewId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteReview(@PathVariable Long bookId,
                             @PathVariable Long reviewId,
                             Authentication authentication) {
        reviewService.deleteReview(authentication.getName(), bookId, reviewId);
    }
}
