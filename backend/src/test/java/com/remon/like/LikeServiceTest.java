package com.remon.like;

import com.remon.book.entity.Book;
import com.remon.book.entity.BookStatus;
import com.remon.book.repository.BookRepository;
import com.remon.exception.BookNotFoundException;
import com.remon.notification.service.NotificationService;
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

import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class LikeServiceTest {

    private static final String EMAIL = "reader@test.com";

    @Mock private BookLikeRepository likeRepository;
    @Mock private BookRepository bookRepository;
    @Mock private UserRepository userRepository;
    @Mock private NotificationService notificationService;
    @InjectMocks private LikeService likeService;

    @BeforeEach
    void setUp() {
        when(userRepository.getByEmail(EMAIL))
                .thenReturn(User.builder().id(7L).email(EMAIL).nickname("독자").provider("local").role(Role.USER).build());
    }

    private void givenBook(boolean isPublic, BookStatus status, Long publishedBy) {
        when(bookRepository.findById(1L)).thenReturn(Optional.of(Book.builder()
                .id(1L).title("책").isAiGenerated(true).isPublic(isPublic).status(status)
                .publishedBy(publishedBy).build()));
    }

    @Test
    @DisplayName("처음 누르면 기록을 남기고 좋아요 수를 올린다")
    void likeFirstTime() {
        givenBook(true, BookStatus.DONE, 99L);
        when(likeRepository.existsByBookIdAndUserId(1L, 7L)).thenReturn(false);
        when(bookRepository.findLikeCount(1L)).thenReturn(Optional.of(1L));

        LikeResponse response = likeService.like(EMAIL, 1L);

        assertThat(response.liked()).isTrue();
        assertThat(response.likeCount()).isEqualTo(1L);
        verify(likeRepository).save(any(BookLike.class));
        verify(bookRepository).incrementLikeCount(1L);
        verify(notificationService).createLikeNotification(99L, 7L, "독자님이 '책'을(를) 좋아해요.", 1L);
    }

    @Test
    @DisplayName("이미 눌렀으면 수를 다시 올리지 않는다")
    void likeTwiceIsNoOp() {
        givenBook(true, BookStatus.DONE, 99L);
        when(likeRepository.existsByBookIdAndUserId(1L, 7L)).thenReturn(true);
        when(bookRepository.findLikeCount(1L)).thenReturn(Optional.of(3L));

        assertThat(likeService.like(EMAIL, 1L).likeCount()).isEqualTo(3L);
        verify(likeRepository, never()).save(any());
        verify(bookRepository, never()).incrementLikeCount(1L);
        verify(notificationService, never()).createLikeNotification(any(), any(), any(), any());
    }

    @Test
    @DisplayName("취소는 누른 적이 있을 때만 수를 줄인다")
    void unlike() {
        givenBook(true, BookStatus.DONE, 99L);
        when(bookRepository.findLikeCount(1L)).thenReturn(Optional.of(0L));

        when(likeRepository.deleteLike(1L, 7L)).thenReturn(0);
        likeService.unlike(EMAIL, 1L);
        verify(bookRepository, never()).decrementLikeCount(1L);

        when(likeRepository.deleteLike(1L, 7L)).thenReturn(1);
        assertThat(likeService.unlike(EMAIL, 1L).liked()).isFalse();
        verify(bookRepository).decrementLikeCount(1L);
    }

    @Test
    @DisplayName("남의 비공개 책·미완성 책에는 좋아요를 누를 수 없다")
    void cannotLikeHiddenBook() {
        givenBook(false, BookStatus.DONE, 99L);
        assertThatThrownBy(() -> likeService.like(EMAIL, 1L)).isInstanceOf(BookNotFoundException.class);

        givenBook(true, BookStatus.GENERATING, 99L);
        assertThatThrownBy(() -> likeService.like(EMAIL, 1L)).isInstanceOf(BookNotFoundException.class);
        verify(likeRepository, never()).save(any());
    }
}
