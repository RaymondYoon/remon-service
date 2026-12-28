package com.remon.review.entity;

import com.remon.book.entity.Book;
import com.remon.user.entity.User;
import jakarta.persistence.*;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.springframework.data.annotation.CreatedDate;
import org.springframework.data.jpa.domain.support.AuditingEntityListener;

import java.time.LocalDateTime;

@Entity
@Table(name = "reviews",
        uniqueConstraints = @UniqueConstraint(columnNames = {"book_id", "user_id"}))
@EntityListeners(AuditingEntityListener.class)
@Getter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class Review {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "book_id", nullable = false)
    private Book book;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    @Column(nullable = false)
    private int rating;

    @Column(columnDefinition = "TEXT")
    private String content;

    @CreatedDate
    @Column(updatable = false)
    private LocalDateTime createdAt;

    /** 작가(책을 만든 사람)의 답글 — 없으면 null */
    @Column(name = "author_reply", columnDefinition = "TEXT")
    private String authorReply;

    @Column(name = "author_replied_at")
    private LocalDateTime authorRepliedAt;

    public void writeReply(String reply, LocalDateTime at) {
        this.authorReply = reply;
        this.authorRepliedAt = at;
    }

    public void removeReply() {
        this.authorReply = null;
        this.authorRepliedAt = null;
    }
}
