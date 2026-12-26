package com.remon.library.entity;

import com.remon.book.entity.Book;
import com.remon.user.entity.User;
import jakarta.persistence.*;
import lombok.*;
import org.springframework.data.annotation.CreatedDate;
import org.springframework.data.jpa.domain.support.AuditingEntityListener;

import java.time.LocalDateTime;

@Entity
@Table(
        name = "user_books",
        uniqueConstraints = @UniqueConstraint(columnNames = {"user_id", "book_id"})
)
@EntityListeners(AuditingEntityListener.class)
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@AllArgsConstructor
@Builder
public class UserBook {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "book_id", nullable = false)
    private Book book;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    @Builder.Default
    private ReadingStatus status = ReadingStatus.SAVED;

    @Column(nullable = false)
    @Builder.Default
    private int lastReadPage = 0;

    @CreatedDate
    @Column(nullable = false, updatable = false)
    private LocalDateTime savedAt;

    /** 마지막으로 읽은 시각 (읽기 시작·쪽 저장 때 갱신) — 홈의 "이어서 읽기" 순서 */
    @Column(name = "last_read_at")
    private LocalDateTime lastReadAt;

    public void touchRead() {
        this.lastReadAt = LocalDateTime.now();
    }

    public void updateStatus(ReadingStatus newStatus) {
        this.status = newStatus;
    }

    public void updateLastReadPage(int page) {
        this.lastReadPage = page;
        touchRead();
    }
}
