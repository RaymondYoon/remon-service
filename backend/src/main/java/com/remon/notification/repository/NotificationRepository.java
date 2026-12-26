package com.remon.notification.repository;

import com.remon.notification.entity.Notification;
import com.remon.notification.entity.NotificationType;
import org.springframework.data.domain.Limit;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;

public interface NotificationRepository extends JpaRepository<Notification, Long> {

    List<Notification> findByReceiverIdOrderByCreatedAtDesc(Long receiverId, Limit limit);

    long countByReceiverIdAndIsReadFalse(Long receiverId);

    @Modifying
    @Query("UPDATE Notification n SET n.isRead = true WHERE n.receiverId = :receiverId AND n.isRead = false")
    void markAllAsReadByReceiverId(Long receiverId);

    boolean existsByReceiverIdAndSenderIdAndTypeAndBookId(Long receiverId, Long senderId, NotificationType type, Long bookId);

    @Modifying
    @Query("DELETE FROM Notification n WHERE n.bookId = :bookId")
    void deleteByBookId(@Param("bookId") Long bookId);

    /** 탈퇴한 사람이 받았거나 그 사람 때문에 생긴 알림을 모두 지운다 */
    @Modifying
    @Query("DELETE FROM Notification n WHERE n.receiverId = :userId OR n.senderId = :userId")
    void deleteByUserId(@Param("userId") Long userId);
}
