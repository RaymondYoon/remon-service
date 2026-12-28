package com.remon.review.service;

import com.remon.book.entity.Book;
import com.remon.book.repository.BookRepository;
import com.remon.exception.BookNotFoundException;
import com.remon.exception.BusinessException;
import com.remon.exception.ErrorCode;
import com.remon.notification.entity.NotificationType;
import com.remon.notification.service.NotificationService;
import com.remon.review.dto.ReviewRequest;
import com.remon.review.dto.ReviewResponse;
import com.remon.review.entity.Review;
import com.remon.review.repository.ReviewRepository;
import com.remon.user.entity.Role;
import com.remon.user.entity.User;
import com.remon.user.repository.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.test.util.ReflectionTestUtils;

import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class ReviewServiceTest {

    private static final String READER_EMAIL = "reader@test.com";
    private static final Long BOOK_ID = 10L;

    @Mock private ReviewRepository reviewRepository;
    @Mock private BookRepository bookRepository;
    @Mock private UserRepository userRepository;
    @Mock private NotificationService notificationService;
    @Mock private com.remon.block.UserBlockRepository userBlockRepository;
    @Mock private com.remon.lemon.service.LemonService lemonService;

    @InjectMocks private ReviewService reviewService;

    private User reader;
    private Book book;

    @BeforeEach
    void setUp() {
        reader = User.builder().id(1L).email(READER_EMAIL).nickname("독자").provider("local").role(Role.USER).build();
        book = Book.builder().id(BOOK_ID).title("우주 고양이").publishedBy(2L).build();
    }

    private static ReviewRequest request(int rating, String content) {
        ReviewRequest request = new ReviewRequest();
        ReflectionTestUtils.setField(request, "rating", rating);
        ReflectionTestUtils.setField(request, "content", content);
        return request;
    }

    private Review review(Long id, User author, Book target) {
        return Review.builder().id(id).book(target).user(author).rating(5).content("좋아요").build();
    }

    @Test
    @DisplayName("createReview - 리뷰를 저장하고 책 작가에게 REVIEW 알림을 보낸다")
    void createReview_성공() {
        when(userRepository.getByEmail(READER_EMAIL)).thenReturn(reader);
        when(bookRepository.findById(BOOK_ID)).thenReturn(Optional.of(book));
        when(reviewRepository.existsByBookIdAndUserId(BOOK_ID, 1L)).thenReturn(false);
        when(reviewRepository.save(any(Review.class))).thenAnswer(inv -> inv.getArgument(0));

        ReviewResponse response = reviewService.createReview(READER_EMAIL, BOOK_ID, request(4, "재밌어요"));

        assertThat(response.getRating()).isEqualTo(4);
        assertThat(response.getContent()).isEqualTo("재밌어요");
        assertThat(response.getNickname()).isEqualTo("독자");
        verify(notificationService).createNotification(
                eq(2L), eq(1L), eq(NotificationType.REVIEW), eq("독자님이 '우주 고양이'에 리뷰를 남겼습니다."));
    }

    @Test
    @DisplayName("createReview - 감상을 10자 이상 쓰면 보너스 레몬을 받고, 짧으면 요청하지도 않는다")
    void createReview_보너스_레몬() {
        when(userRepository.getByEmail(READER_EMAIL)).thenReturn(reader);
        when(bookRepository.findById(BOOK_ID)).thenReturn(Optional.of(book));
        when(reviewRepository.existsByBookIdAndUserId(BOOK_ID, 1L)).thenReturn(false);
        when(reviewRepository.save(any(Review.class))).thenAnswer(inv -> inv.getArgument(0));
        when(lemonService.grantReviewBonus(1L)).thenReturn(true);

        ReviewResponse shortOne = reviewService.createReview(READER_EMAIL, BOOK_ID, request(5, "  좋아요  "));
        org.assertj.core.api.Assertions.assertThat(shortOne.isLemonRewarded()).isFalse();
        org.mockito.Mockito.verify(lemonService, org.mockito.Mockito.never()).grantReviewBonus(any());

        ReviewResponse longOne = reviewService.createReview(READER_EMAIL, BOOK_ID, request(5, "결말이 정말 마음에 들었어요"));
        org.assertj.core.api.Assertions.assertThat(longOne.isLemonRewarded()).isTrue();
    }

    @Test
    @DisplayName("createReview - 내가 만든 책에는 리뷰를 남길 수 없다")
    void createReview_내_책() {
        Book mine = Book.builder().id(BOOK_ID).title("내 책").publishedBy(1L).build();
        when(userRepository.getByEmail(READER_EMAIL)).thenReturn(reader);
        when(bookRepository.findById(BOOK_ID)).thenReturn(Optional.of(mine));

        org.assertj.core.api.Assertions.assertThatThrownBy(
                        () -> reviewService.createReview(READER_EMAIL, BOOK_ID, request(5, "최고")))
                .isInstanceOf(IllegalStateException.class);
        verify(reviewRepository, org.mockito.Mockito.never()).save(any(Review.class));
    }

    @Test
    @DisplayName("createReview - 한 사람은 책 한 권에 리뷰 1개만 쓸 수 있다")
    void createReview_중복() {
        when(userRepository.getByEmail(READER_EMAIL)).thenReturn(reader);
        when(bookRepository.findById(BOOK_ID)).thenReturn(Optional.of(book));
        when(reviewRepository.existsByBookIdAndUserId(BOOK_ID, 1L)).thenReturn(true);

        assertThatThrownBy(() -> reviewService.createReview(READER_EMAIL, BOOK_ID, request(5, "또")))
                .isInstanceOf(IllegalStateException.class);
        verify(reviewRepository, never()).save(any());
        verify(notificationService, never()).createNotification(anyLong(), anyLong(), any(), any());
    }

    @Test
    @DisplayName("createReview - 없는 책이면 BookNotFoundException")
    void createReview_책_없음() {
        when(userRepository.getByEmail(READER_EMAIL)).thenReturn(reader);
        when(bookRepository.findById(BOOK_ID)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> reviewService.createReview(READER_EMAIL, BOOK_ID, request(5, "")))
                .isInstanceOf(BookNotFoundException.class);
    }

    @Test
    @DisplayName("createReview - 작가 정보가 없는(수동 등록) 책은 알림을 보내지 않는다")
    void createReview_작가_없는_책() {
        Book manual = Book.builder().id(BOOK_ID).title("수동 등록").build();
        when(userRepository.getByEmail(READER_EMAIL)).thenReturn(reader);
        when(bookRepository.findById(BOOK_ID)).thenReturn(Optional.of(manual));
        when(reviewRepository.save(any(Review.class))).thenAnswer(inv -> inv.getArgument(0));

        reviewService.createReview(READER_EMAIL, BOOK_ID, request(3, "보통"));

        verify(notificationService, never()).createNotification(any(), any(), any(), any());
    }

    @Test
    @DisplayName("replyToReview - 책을 만든 사람만 답글을 달 수 있고, 처음 달 때만 리뷰 쓴 사람에게 알린다")
    void replyToReview() {
        User author = User.builder().id(2L).email("author@test.com").nickname("작가").provider("local").role(Role.USER).build();
        Review readersReview = review(100L, reader, book);
        when(userRepository.getByEmail("author@test.com")).thenReturn(author);
        when(userRepository.getByEmail(READER_EMAIL)).thenReturn(reader);
        when(reviewRepository.findById(100L)).thenReturn(Optional.of(readersReview));

        // 작가가 아닌 사람(리뷰를 쓴 본인 포함)은 달 수 없다
        assertThatThrownBy(() -> reviewService.replyToReview(READER_EMAIL, BOOK_ID, 100L, "내가 작가다"))
                .isInstanceOfSatisfying(BusinessException.class,
                        e -> assertThat(e.getErrorCode()).isEqualTo(ErrorCode.ACCESS_DENIED));
        assertThat(readersReview.getAuthorReply()).isNull();

        ReviewResponse first = reviewService.replyToReview("author@test.com", BOOK_ID, 100L, "  읽어 줘서 고마워요  ");
        assertThat(first.getReply()).isEqualTo("읽어 줘서 고마워요");
        assertThat(first.getRepliedAt()).isNotNull();
        reviewService.replyToReview("author@test.com", BOOK_ID, 100L, "고쳐 쓴 답글");
        assertThat(readersReview.getAuthorReply()).isEqualTo("고쳐 쓴 답글");
        verify(notificationService, times(1)).createNotification(
                eq(1L), eq(2L), eq(com.remon.notification.entity.NotificationType.REVIEW_REPLY), any(), eq(BOOK_ID));

        reviewService.deleteReply("author@test.com", BOOK_ID, 100L);
        assertThat(readersReview.getAuthorReply()).isNull();
        assertThat(readersReview.getAuthorRepliedAt()).isNull();
    }

    @Test
    @DisplayName("deleteReview - 작성자 본인만 삭제할 수 있다")
    void deleteReview_권한() {
        User other = User.builder().id(9L).email("other@test.com").nickname("남").provider("local").role(Role.USER).build();
        Review othersReview = review(100L, other, book);
        when(userRepository.getByEmail(READER_EMAIL)).thenReturn(reader);
        when(reviewRepository.findById(100L)).thenReturn(Optional.of(othersReview));

        assertThatThrownBy(() -> reviewService.deleteReview(READER_EMAIL, BOOK_ID, 100L))
                .isInstanceOfSatisfying(BusinessException.class,
                        e -> assertThat(e.getErrorCode()).isEqualTo(ErrorCode.ACCESS_DENIED));
        verify(reviewRepository, never()).delete(any());
    }

    @Test
    @DisplayName("deleteReview - 경로의 책과 리뷰의 책이 다르면 거부한다")
    void deleteReview_다른_책() {
        Review mine = review(100L, reader, book);
        when(userRepository.getByEmail(READER_EMAIL)).thenReturn(reader);
        when(reviewRepository.findById(100L)).thenReturn(Optional.of(mine));

        assertThatThrownBy(() -> reviewService.deleteReview(READER_EMAIL, 999L, 100L))
                .isInstanceOf(IllegalArgumentException.class);
        verify(reviewRepository, never()).delete(any());
    }

    @Test
    @DisplayName("deleteReview - 본인 리뷰는 삭제된다 / 없는 리뷰는 REVIEW_NOT_FOUND")
    void deleteReview_성공과_없음() {
        Review mine = review(100L, reader, book);
        when(userRepository.getByEmail(READER_EMAIL)).thenReturn(reader);
        when(reviewRepository.findById(100L)).thenReturn(Optional.of(mine));
        when(reviewRepository.findById(404L)).thenReturn(Optional.empty());

        reviewService.deleteReview(READER_EMAIL, BOOK_ID, 100L);
        verify(reviewRepository).delete(mine);

        assertThatThrownBy(() -> reviewService.deleteReview(READER_EMAIL, BOOK_ID, 404L))
                .isInstanceOfSatisfying(BusinessException.class,
                        e -> assertThat(e.getErrorCode()).isEqualTo(ErrorCode.REVIEW_NOT_FOUND));
    }
}
