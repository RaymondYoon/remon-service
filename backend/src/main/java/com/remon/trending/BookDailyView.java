package com.remon.trending;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;

import java.time.LocalDate;

/** 책 한 권의 하루 조회수 — "이번 주 인기 책" 순위에 쓴다 */
@Entity
@Table(name = "book_daily_views",
        uniqueConstraints = @UniqueConstraint(name = "uk_book_daily_views", columnNames = {"book_id", "view_date"}))
public class BookDailyView {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "book_id", nullable = false)
    private Long bookId;

    @Column(name = "view_date", nullable = false)
    private LocalDate viewDate;

    @Column(nullable = false)
    private int views;

    protected BookDailyView() {}

    public BookDailyView(Long bookId, LocalDate viewDate) {
        this.bookId = bookId;
        this.viewDate = viewDate;
        this.views = 1;
    }

    public Long getBookId() { return bookId; }
    public LocalDate getViewDate() { return viewDate; }
    public int getViews() { return views; }
}
