package com.remon.review.service;

import com.remon.exception.BookNotFoundException;
import org.springframework.data.domain.Limit;
import com.remon.exception.BusinessException;
import com.remon.exception.ErrorCode;
import com.remon.book.entity.Book;
import com.remon.book.repository.BookRepository;
import com.remon.notification.entity.NotificationType;
import com.remon.notification.service.NotificationService;
import com.remon.review.dto.ReviewRequest;
import com.remon.review.dto.ReviewResponse;
import com.remon.review.entity.Review;
import com.remon.review.repository.ReviewRepository;
import com.remon.user.entity.Avatar;
import com.remon.user.entity.User;
import com.remon.user.repository.UserRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.stream.Collectors;

@Service
@Transactional
public class ReviewService {

    private final ReviewRepository reviewRepository;
    private final BookRepository bookRepository;
    private final UserRepository userRepository;
    private final NotificationService notificationService;
    private final com.remon.block.UserBlockRepository userBlockRepository;
    private final com.remon.lemon.service.LemonService lemonService;

    /** 보너스 레몬을 받으려면 감상을 이만큼은 써야 한다 (별점만 누른 리뷰 제외) */
    static final int MIN_CONTENT_FOR_BONUS = 10;

    public ReviewService(ReviewRepository reviewRepository, BookRepository bookRepository,
                         UserRepository userRepository, NotificationService notificationService,
                         com.remon.block.UserBlockRepository userBlockRepository,
                         com.remon.lemon.service.LemonService lemonService) {
        this.reviewRepository = reviewRepository;
        this.bookRepository = bookRepository;
        this.userRepository = userRepository;
        this.notificationService = notificationService;
        this.userBlockRepository = userBlockRepository;
        this.lemonService = lemonService;
    }

    public ReviewResponse createReview(String email, Long bookId, ReviewRequest request) {
        User user = userRepository.getByEmail(email);
        Book book = bookRepository.findById(bookId)
                .orElseThrow(() -> new BookNotFoundException(bookId));
        if (book.isAiGenerated() && book.getStatus() != com.remon.book.entity.BookStatus.DONE) {
            throw new IllegalStateException("완성된 책에만 리뷰를 남길 수 있습니다.");
        }
        // 남의 비공개 책은 없는 책처럼 응답한다
        if (!book.isReadableBy(user.getId())) {
            throw new BookNotFoundException(bookId);
        }
        if (user.getId().equals(book.getPublishedBy())) {
            throw new IllegalStateException("내가 만든 책에는 리뷰를 남길 수 없습니다.");
        }
        if (reviewRepository.existsByBookIdAndUserId(bookId, user.getId())) {
            throw new IllegalStateException("이미 리뷰를 작성했습니다.");
        }
        Review review = Review.builder()
                .book(book)
                .user(user)
                .rating(request.getRating())
                .content(request.getContent())
                .build();
        Review saved = reviewRepository.save(review);
        String written = request.getContent() == null ? "" : request.getContent().trim();
        boolean rewarded = written.length() >= MIN_CONTENT_FOR_BONUS && lemonService.grantReviewBonus(user.getId());
        ReviewResponse response = toResponse(saved, rewarded);
        if (book.getPublishedBy() != null) {
            String message = user.getNickname() + "님이 '" + book.getTitle() + "'에 리뷰를 남겼습니다.";
            notificationService.createNotification(book.getPublishedBy(), user.getId(), NotificationType.REVIEW, message);
        }
        return response;
    }

    /** 리뷰 목록 — 비공개·미완성 책의 리뷰는 만든 사람에게만 보인다 (viewerEmail 은 비로그인이면 null) */
    @Transactional(readOnly = true)
    public List<ReviewResponse> getReviews(Long bookId, String viewerEmail) {
        Book book = bookRepository.findById(bookId).orElse(null);
        Long viewerId = viewerEmail == null ? null
                : userRepository.findByEmail(viewerEmail).map(User::getId).orElse(null);
        if (book != null) {
            boolean listed = book.isPublic()
                    && (!book.isAiGenerated() || book.getStatus() == com.remon.book.entity.BookStatus.DONE);
            boolean mine = viewerId != null && viewerId.equals(book.getPublishedBy());
            if (!listed && !mine) throw new BookNotFoundException(bookId);
        }
        // 내가 숨긴 사람의 리뷰는 보여 주지 않는다
        java.util.Set<Long> blocked = viewerId == null ? java.util.Set.of()
                : java.util.Set.copyOf(userBlockRepository.findBlockedIds(viewerId));
        return reviewRepository.findByBookIdOrderByCreatedAtDesc(bookId, Limit.of(100)).stream()
                .filter(review -> !blocked.contains(review.getUser().getId()))
                .map(this::toResponse)
                .collect(Collectors.toList());
    }

    public void deleteReview(String email, Long bookId, Long reviewId) {
        User user = userRepository.getByEmail(email);
        Review review = reviewOfBook(bookId, reviewId);
        if (!review.getUser().getId().equals(user.getId())) {
            throw new BusinessException(ErrorCode.ACCESS_DENIED, "삭제 권한이 없습니다.");
        }
        reviewRepository.delete(review);
    }

    /** 작가의 답글 — 이 책을 만든 사람만 쓴다. 처음 달 때만 리뷰를 쓴 사람에게 알린다 (고칠 때는 알리지 않음) */
    public ReviewResponse replyToReview(String email, Long bookId, Long reviewId, String content) {
        User author = userRepository.getByEmail(email);
        Review review = reviewOfBook(bookId, reviewId);
        Book book = review.getBook();
        if (!author.getId().equals(book.getPublishedBy())) {
            throw new BusinessException(ErrorCode.ACCESS_DENIED, "내가 만든 책의 리뷰에만 답글을 달 수 있습니다.");
        }
        boolean first = review.getAuthorReply() == null;
        review.writeReply(content.strip(), java.time.LocalDateTime.now());
        if (first) {
            String message = author.getNickname() + "님이 '" + book.getTitle() + "'에 남긴 리뷰에 답글을 달았습니다.";
            notificationService.createNotification(review.getUser().getId(), author.getId(),
                    NotificationType.REVIEW_REPLY, message, bookId);
        }
        return toResponse(review);
    }

    public void deleteReply(String email, Long bookId, Long reviewId) {
        User author = userRepository.getByEmail(email);
        Review review = reviewOfBook(bookId, reviewId);
        if (!author.getId().equals(review.getBook().getPublishedBy())) {
            throw new BusinessException(ErrorCode.ACCESS_DENIED, "삭제 권한이 없습니다.");
        }
        review.removeReply();
    }

    private Review reviewOfBook(Long bookId, Long reviewId) {
        Review review = reviewRepository.findById(reviewId)
                .orElseThrow(() -> new BusinessException(ErrorCode.REVIEW_NOT_FOUND, "리뷰를 찾을 수 없습니다. id=" + reviewId));
        if (!review.getBook().getId().equals(bookId)) {
            throw new IllegalArgumentException("해당 책의 리뷰가 아닙니다.");
        }
        return review;
    }

    /** 관리자 리뷰 삭제 — 작성자 확인 없이 삭제 */
    public void deleteReviewAsAdmin(Long reviewId) {
        Review review = reviewRepository.findById(reviewId)
                .orElseThrow(() -> new BusinessException(ErrorCode.REVIEW_NOT_FOUND, "리뷰를 찾을 수 없습니다. id=" + reviewId));
        reviewRepository.delete(review);
    }

    private ReviewResponse toResponse(Review review) {
        return toResponse(review, false);
    }

    private ReviewResponse toResponse(Review review, boolean lemonRewarded) {
        return ReviewResponse.builder()
                .lemonRewarded(lemonRewarded)
                .id(review.getId())
                .bookId(review.getBook().getId())
                .userId(review.getUser().getId())
                .nickname(review.getUser().getNickname())
                .avatar(Avatar.orDefault(review.getUser().getAvatar()))
                .rating(review.getRating())
                .content(review.getContent())
                .createdAt(review.getCreatedAt() != null
                        ? review.getCreatedAt().toLocalDate().toString() : null)
                .reply(review.getAuthorReply())
                .repliedAt(review.getAuthorRepliedAt() != null
                        ? review.getAuthorRepliedAt().toLocalDate().toString() : null)
                .build();
    }
}
