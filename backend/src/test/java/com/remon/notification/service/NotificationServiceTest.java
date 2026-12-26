package com.remon.notification.service;

import com.remon.exception.BusinessException;
import com.remon.exception.ErrorCode;
import com.remon.notification.dto.NotificationResponse;
import com.remon.notification.entity.Notification;
import com.remon.notification.entity.NotificationType;
import com.remon.notification.repository.NotificationRepository;
import com.remon.user.entity.Role;
import com.remon.user.entity.User;
import com.remon.user.repository.UserRepository;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.NoSuchElementException;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class NotificationServiceTest {

    private static final String EMAIL = "me@test.com";

    @Mock private NotificationRepository notificationRepository;
    @Mock private UserRepository userRepository;
    @Mock private com.remon.follow.repository.FollowRepository followRepository;

    @InjectMocks private NotificationService notificationService;

    private final User me = User.builder().id(1L).email(EMAIL).nickname("나").provider("local").role(Role.USER).build();

    private static Notification notification(Long id, Long receiverId) {
        return Notification.builder()
                .id(id).receiverId(receiverId).senderId(2L)
                .type(NotificationType.REVIEW).message("리뷰가 달렸어요").build();
    }

    @Test
    @DisplayName("createLikeNotification - 같은 사람이 같은 책에 다시 눌러도 한 번만, 내 책에 내가 누르면 보내지 않는다")
    void createLikeNotification() {
        notificationService.createLikeNotification(1L, 1L, "내 좋아요", 5L);
        notificationService.createLikeNotification(null, 2L, "작가 없는 책", 5L);
        verify(notificationRepository, never()).save(any());

        when(notificationRepository.existsByReceiverIdAndSenderIdAndTypeAndBookId(1L, 2L, NotificationType.LIKE, 5L))
                .thenReturn(false, true);
        notificationService.createLikeNotification(1L, 2L, "좋아해요", 5L);
        notificationService.createLikeNotification(1L, 2L, "좋아해요", 5L);

        ArgumentCaptor<Notification> captor = ArgumentCaptor.forClass(Notification.class);
        verify(notificationRepository).save(captor.capture());
        assertThat(captor.getValue().getType()).isEqualTo(NotificationType.LIKE);
        assertThat(captor.getValue().getBookId()).isEqualTo(5L);
    }

    @Test
    @DisplayName("notifyFollowersOfNewBook - 팔로워에게 새 책 알림을 보내고, 이미 다른 알림을 받은 사람은 건너뛴다")
    void notifyFollowersOfNewBook() {
        when(followRepository.findFollowerIds(org.mockito.ArgumentMatchers.eq(1L), any()))
                .thenReturn(java.util.List.of(2L, 3L, 4L));

        notificationService.notifyFollowersOfNewBook(1L, "작가", "새 책", 9L, 3L);

        @SuppressWarnings("unchecked")
        ArgumentCaptor<java.util.List<Notification>> captor = ArgumentCaptor.forClass(java.util.List.class);
        verify(notificationRepository).saveAll(captor.capture());
        assertThat(captor.getValue()).extracting(Notification::getReceiverId).containsExactly(2L, 4L);
        assertThat(captor.getValue().get(0).getType()).isEqualTo(NotificationType.NEW_BOOK);
        assertThat(captor.getValue().get(0).getBookId()).isEqualTo(9L);
    }

    @Test
    @DisplayName("createNotification - 자기 자신에게 보내는 알림은 만들지 않는다 (내 책에 내가 리뷰)")
    void createNotification_자기_자신() {
        notificationService.createNotification(1L, 1L, NotificationType.REVIEW, "내 리뷰");

        verify(notificationRepository, never()).save(any());
    }

    @Test
    @DisplayName("createNotification - 수신자·발신자·종류·메시지를 그대로 저장한다")
    void createNotification_저장() {
        notificationService.createNotification(1L, 2L, NotificationType.FOLLOW, "작가님이 팔로우했습니다.");

        ArgumentCaptor<Notification> saved = ArgumentCaptor.forClass(Notification.class);
        verify(notificationRepository).save(saved.capture());
        assertThat(saved.getValue().getReceiverId()).isEqualTo(1L);
        assertThat(saved.getValue().getSenderId()).isEqualTo(2L);
        assertThat(saved.getValue().getType()).isEqualTo(NotificationType.FOLLOW);
        assertThat(saved.getValue().isRead()).isFalse();
    }

    @Test
    @DisplayName("createBookNotification - 본인에게 보내는 책 알림은 bookId 와 함께 저장된다")
    void createBookNotification() {
        notificationService.createBookNotification(1L, NotificationType.BOOK_GENERATED, "완성!", 42L);

        ArgumentCaptor<Notification> saved = ArgumentCaptor.forClass(Notification.class);
        verify(notificationRepository).save(saved.capture());
        assertThat(saved.getValue().getReceiverId()).isEqualTo(1L);
        assertThat(saved.getValue().getBookId()).isEqualTo(42L);
        assertThat(saved.getValue().getType()).isEqualTo(NotificationType.BOOK_GENERATED);
    }

    @Test
    @DisplayName("markAsRead - 내 알림은 읽음 처리된다")
    void markAsRead_성공() {
        Notification mine = notification(5L, 1L);
        when(userRepository.getByEmail(EMAIL)).thenReturn(me);
        when(notificationRepository.findById(5L)).thenReturn(Optional.of(mine));

        NotificationResponse response = notificationService.markAsRead(EMAIL, 5L);

        assertThat(mine.isRead()).isTrue();
        assertThat(response.isRead()).isTrue();
    }

    @Test
    @DisplayName("markAsRead - 남의 알림은 ACCESS_DENIED, 없는 알림은 NoSuchElementException")
    void markAsRead_권한과_없음() {
        Notification others = notification(6L, 99L);
        when(userRepository.getByEmail(EMAIL)).thenReturn(me);
        when(notificationRepository.findById(6L)).thenReturn(Optional.of(others));
        when(notificationRepository.findById(404L)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> notificationService.markAsRead(EMAIL, 6L))
                .isInstanceOfSatisfying(BusinessException.class,
                        e -> assertThat(e.getErrorCode()).isEqualTo(ErrorCode.ACCESS_DENIED));
        assertThat(others.isRead()).isFalse();

        assertThatThrownBy(() -> notificationService.markAsRead(EMAIL, 404L))
                .isInstanceOf(NoSuchElementException.class);
    }

    @Test
    @DisplayName("markAllAsRead / getUnreadCount - 로그인 사용자의 id 기준으로 동작한다")
    void 전체_읽음과_개수() {
        when(userRepository.getByEmail(EMAIL)).thenReturn(me);
        when(notificationRepository.countByReceiverIdAndIsReadFalse(1L)).thenReturn(3L);

        assertThat(notificationService.getUnreadCount(EMAIL)).isEqualTo(3L);

        notificationService.markAllAsRead(EMAIL);
        verify(notificationRepository).markAllAsReadByReceiverId(1L);
    }
}
