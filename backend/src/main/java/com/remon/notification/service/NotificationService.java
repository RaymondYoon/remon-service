package com.remon.notification.service;

import com.remon.exception.BusinessException;
import org.springframework.data.domain.Limit;
import com.remon.exception.ErrorCode;
import com.remon.notification.dto.NotificationResponse;
import com.remon.notification.entity.Notification;
import com.remon.notification.entity.NotificationType;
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

    public NotificationService(NotificationRepository notificationRepository,
                               UserRepository userRepository) {
        this.notificationRepository = notificationRepository;
        this.userRepository = userRepository;
    }

    public void createNotification(Long receiverId, Long senderId, NotificationType type, String message) {
        if (receiverId.equals(senderId)) return;
        Notification notification = Notification.builder()
                .receiverId(receiverId)
                .senderId(senderId)
                .type(type)
                .message(message)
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
