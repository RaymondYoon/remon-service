package com.remon.book.entity;

import jakarta.persistence.*;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.LocalDate;
import java.time.LocalDateTime;

@Entity
@Table(name = "book")
@Getter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class Book {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    private String title;
    private String author;
    private String isbn;
    @Setter
    @Column(columnDefinition = "TEXT")
    private String coverImageUrl;
    private String fileurl;
    private double price;
    private String description;
    private LocalDate publishedDate;
    private Long publishedBy;

    // AI 생성 책을 위한 필드
    @Column(columnDefinition = "TEXT")
    private String content;         // AI가 생성한 본문

    @Builder.Default
    private boolean isAiGenerated = false;  // 수동 등록 기본값 false

    private String genre;           // 생성 시 사용한 장르 (예: SF, 판타지)
    private String tone;            // 생성 시 사용한 톤 (예: WARM, DARK)
    /** 문체 (V24) — PLAIN / LIVELY. NULL = 문체를 고르기 전에 만든 책(LIVELY 로 본다) */
    @Column(length = 10)
    private String style;

    @Enumerated(EnumType.STRING)
    @Builder.Default
    private BookStatus status = BookStatus.DONE;

    @Builder.Default
    private boolean isPublic = true;

    @Builder.Default
    @Column(columnDefinition = "bigint default 0")
    private Long viewCount = 0L;

    // 좋아요 수 — 좋아요순 정렬용 (실제 기록은 book_likes)
    @Builder.Default
    @Column(name = "like_count", nullable = false, columnDefinition = "bigint default 0 not null")
    private long likeCount = 0L;

    // 이어 쓰기: 이 책이 다음 편으로 이어받은 책 (null = 독립된 책)
    @Column(name = "parent_book_id")
    private Long parentBookId;

    // 생성 요청 시각 — 오래 멈춘 PENDING/GENERATING 복구 기준
    @Builder.Default
    @Column(name = "created_at", updatable = false)
    private LocalDateTime createdAt = LocalDateTime.now();

    // 생성 실패 시 레몬 환불 여부 — 중복 환불 방지 플래그
    @Builder.Default
    @Column(name = "lemon_refunded", nullable = false)
    private boolean lemonRefunded = false;

    // 신고가 쌓여 관리자가 확인할 때까지 목록에서 가린 책
    @Builder.Default
    @Column(name = "report_hidden", nullable = false, columnDefinition = "boolean default false not null")
    private boolean reportHidden = false;

    // 관리자가 비공개로 돌린 책 — 작가만 볼 수 있고, 작가가 공개로 바꿔도 풀리지 않는다 (관리자만 풀 수 있다)
    @Builder.Default
    @Column(name = "admin_hidden", nullable = false, columnDefinition = "boolean default false not null")
    private boolean adminHidden = false;

    /** 다른 사람에게 열려 있는 책인지 — 작가가 공개로 두었고 관리자가 가리지 않은 책 */
    public boolean isOpen() {
        return isPublic && !adminHidden;
    }

    public void changeAdminHidden(boolean hidden) {
        this.adminHidden = hidden;
    }

    /** 이 사람이 읽을 수 있는 책인지 — 내 책이거나, 완성된 공개 책 (userId 가 null 이면 로그인하지 않은 사람) */
    public boolean isReadableBy(Long userId) {
        boolean mine = publishedBy != null && publishedBy.equals(userId);
        boolean finished = !isAiGenerated || status == null || status == BookStatus.DONE;
        return mine || (finished && isOpen());
    }

    /** 작가가 제목·본문을 고친다 (null 인 값은 그대로 둔다) */
    public void edit(String newTitle, String newContent) {
        if (newTitle != null) this.title = newTitle;
        if (newContent != null) this.content = newContent;
    }

    /** 작가가 탈퇴했지만 남겨 두는 책 — 이름을 바꾸고 계정과의 연결을 끊는다 */
    public void orphan(String authorLabel) {
        this.author = authorLabel;
        this.publishedBy = null;
    }

    public void changeVisibility(boolean isPublic) {
        this.isPublic = isPublic;
    }
}
