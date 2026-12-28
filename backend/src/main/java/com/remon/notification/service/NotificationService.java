package com.remon.notification.service;

import com.remon.exception.BusinessException;
import org.springframework.data.domain.Limit;
import com.remon.exception.ErrorCode;
import com.remon.notification.dto.NotificationResponse;
import com.remon.notification.entity.Notification;
import com.remon.notification.entity.NotificationType;
import com.remon.follow.repository.FollowRepository;
import com.remon.notification.repository.NotificationRepository;
import com.remon.user.entity.User;
import com.remon.user.repository.UserRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.NoSuchElementException;
import java.util.stream.Collectors;

@Service
@Transactional
public class NotificationService {

    private final NotificationRepository notificationRepository;
    private final UserRepository userRepository;
    private final FollowRepository followRepository;

    /** 새 책 알림을 받는 팔로워 수 한도 (한 번에 너무 많은 행을 넣지 않도록) */
    private static final int MAX_FOLLOWER_NOTIFICATIONS = 500;

    public NotificationService(NotificationRepository notificationRepository,
                               UserRepository userRepository, FollowRepository followRepository) {
        this.notificationRepository = notificationRepository;
        this.userRepository = userRepository;
        this.followRepository = followRepository;
    }

    /** 작가를 팔로우하는 사람들에게 새 책을 알린다 (exceptId 는 이미 다른 알림을 받은 사람 — 건너뛴다) */
    public void notifyFollowersOfNewBook(Long authorId, String authorName, String title, Long bookId, Long exceptId) {
        List<Notification> notifications = followRepository
                .findFollowerIds(authorId, Limit.of(MAX_FOLLOWER_NOTIFICATIONS)).stream()
                .filter(followerId -> !followerId.equals(authorId) && !followerId.equals(exceptId))
                .map(followerId -> Notification.builder()
                        .receiverId(followerId)
                        .senderId(authorId)
                        .type(NotificationType.NEW_BOOK)
                        .message(authorName + "님이 새 책 '" + title + "'을(를) 냈어요.")
                        .bookId(bookId)
                        .build())
                .collect(Collectors.toList());
        notificationRepository.saveAll(notifications);
    }

    public void createNotification(Long receiverId, Long senderId, NotificationType type, String message) {
        createNotification(receiverId, senderId, type, message, null);
    }

    /** bookId 를 주면 알림을 눌렀을 때 그 책으로 간다 (책이 지워지면 알림도 함께 지워진다) */
    public void createNotification(Long receiverId, Long senderId, NotificationType type, String message, Long bookId) {
        if (receiverId.equals(senderId)) return;
        Notification notification = Notification.builder()
                .receiverId(receiverId)
                .senderId(senderId)
                .type(type)
                .message(message)
                .bookId(bookId)
                .build();
        notificationRepository.save(notification);
    }

    /** 좋아요 알림 — 같은 사람이 같은 책에 눌렀다 취소했다 다시 눌러도 한 번만 보낸다 */
    public void createLikeNotification(Long receiverId, Long senderId, String message, Long bookId) {
        if (receiverId == null || receiverId.equals(senderId)) return;
        if (notificationRepository.existsByReceiverIdAndSenderIdAndTypeAndBookId(
                receiverId, senderId, NotificationType.LIKE, bookId)) return;
        notificationRepository.save(Notification.builder()
                .receiverId(receiverId)
                .senderId(senderId)
                .type(NotificationType.LIKE)
                .message(message)
                .bookId(bookId)
                .build());
    }

    public void createBookNotification(Long userId, NotificationType type, String message, Long bookId) {
        Notification notification = Notification.builder()
                .receiverId(userId)
                .senderId(userId)
                .type(type)
                .message(message)
                .bookId(bookId)
                .build();
        notificationRepository.save(notification);
    }

    @Transactional(readOnly = true)
    public List<NotificationResponse> getMyNotifications(String email) {
        User user = userRepository.getByEmail(email);
        return notificationRepository.findByReceiverIdOrderByCreatedAtDesc(user.getId(), Limit.of(50)).stream()
                .map(this::toResponse)
                .collect(Collectors.toList());
    }

    public NotificationResponse markAsRead(String email, Long notificationId) {
        User user = userRepository.getByEmail(email);
        Notification notification = notificationRepository.findById(notificationId)
                .orElseThrow(() -> new NoSuchElementException("알림을 찾을 수 없습니다. id=" + notificationId));
        if (!notification.getReceiverId().equals(user.getId())) {
            throw new BusinessException(ErrorCode.ACCESS_DENIED, "접근 권한이 없습니다.");
        }
        notification.markAsRead();
        return toResponse(notification);
    }

    public void markAllAsRead(String email) {
        User user = userRepository.getByEmail(email);
        notificationRepository.markAllAsReadByReceiverId(user.getId());
    }

    @Transactional(readOnly = true)
    public long getUnreadCount(String email) {
        User user = userRepository.getByEmail(email);
        return notificationRepository.countByReceiverIdAndIsReadFalse(user.getId());
    }

    private NotificationResponse toResponse(Notification n) {
        return NotificationResponse.builder()
                .id(n.getId())
                .senderId(n.getSenderId())
                .type(n.getType())
                .message(n.getMessage())
                .bookId(n.getBookId())
                .isRead(n.isRead())
                .createdAt(n.getCreatedAt() != null ? n.getCreatedAt().toLocalDate().toString() : null)
                .build();
    }
}
