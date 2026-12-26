package com.remon.like;

import jakarta.persistence.*;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;

/** 책 좋아요 — 한 사람이 한 책에 한 번 */
@Entity
@Table(name = "book_likes",
        uniqueConstraints = @UniqueConstraint(columnNames = {"book_id", "user_id"}))
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class BookLike {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "book_id", nullable = false)
    private Long bookId;

    @Column(name = "user_id", nullable = false)
    private Long userId;

    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;

    public BookLike(Long bookId, Long userId) {
        this.bookId = bookId;
        this.userId = userId;
        this.createdAt = LocalDateTime.now();
    }
}
