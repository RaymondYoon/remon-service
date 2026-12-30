package com.remon.book.repository;

import com.remon.book.entity.Book;
import com.remon.book.entity.BookStatus;
import org.springframework.data.domain.Limit;
import org.springframework.data.domain.Pageable;
import org.springframework.cache.annotation.CacheEvict;
import org.springframework.cache.annotation.Cacheable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.Collection;
import java.util.List;
import java.util.Optional;

public interface BookRepository extends JpaRepository<Book, Long> {

    // ── 공통 JPQL 조건 ─────────────────────────────────────────────────────
    // 목록 노출 대상: 공개된 책 중 수동 등록 책 또는 생성 완료(DONE)된 AI 책 — 신고가 쌓여 가려진 책은 뺀다
    // 관리자가 정지한 계정의 책도 뺀다 (정지를 풀면 다시 보인다)
    String VISIBLE = "(b.isPublic = true AND b.reportHidden = false AND b.adminHidden = false"
            + " AND (b.isAiGenerated = false OR b.status = :doneStatus)"
            + " AND NOT EXISTS (SELECT 1 FROM User su WHERE su.id = b.publishedBy AND su.suspendedAt IS NOT NULL))";
    // 키워드 검색: 제목/작가/장르/키워드(description 에 "키워드: a, b" 로 들어 있다) — keyword 가 null 이면 조건 무시
    String KEYWORD_MATCH = """
            (:keyword IS NULL
             OR LOWER(b.title)  LIKE LOWER(CONCAT('%', :keyword, '%'))
             OR LOWER(b.author) LIKE LOWER(CONCAT('%', :keyword, '%'))
             OR LOWER(b.genre)  LIKE LOWER(CONCAT('%', :keyword, '%'))
             OR LOWER(b.description) LIKE LOWER(CONCAT('%', :keyword, '%')))""";
    String VISIBLE_AND_KEYWORD = " WHERE " + VISIBLE + " AND " + KEYWORD_MATCH;

    // ── 목록 조회 ──────────────────────────────────────────────────────────

    /** 한 사람이 만든 모든 책 (상태·공개 여부와 상관없이) — 탈퇴 시 정리용 */
    List<Book> findByPublishedBy(Long publishedBy);

    /** 주어진 id 중 목록에 보이는(공개·완성) 책 */
    @Query("SELECT b FROM Book b WHERE b.id IN :ids AND " + VISIBLE)
    List<Book> findVisibleByIds(@Param("ids") Collection<Long> ids, @Param("doneStatus") BookStatus doneStatus);

    /** [id, title] — 목록에 보이는(공개·완성) 책만 */
    @Query("SELECT b.id, b.title FROM Book b WHERE b.id IN :ids AND " + VISIBLE)
    List<Object[]> findListedTitles(@Param("ids") Collection<Long> ids, @Param("doneStatus") BookStatus doneStatus);

    @Query("SELECT b FROM Book b" + VISIBLE_AND_KEYWORD
            + " AND (:cursor IS NULL OR b.id < :cursor) ORDER BY b.id DESC")
    List<Book> findBooksWithCursor(
            @Param("cursor") Long cursor,
            @Param("keyword") String keyword,
            @Param("doneStatus") BookStatus doneStatus,
            Pageable pageable
    );

    @Cacheable("books-views")
    @Query("SELECT b FROM Book b" + VISIBLE_AND_KEYWORD + " ORDER BY b.viewCount DESC, b.id DESC")
    List<Book> findBooksSortedByViews(
            @Param("keyword") String keyword,
            @Param("doneStatus") BookStatus doneStatus,
            Pageable pageable
    );

    @Query("SELECT b FROM Book b" + VISIBLE_AND_KEYWORD + " ORDER BY b.likeCount DESC, b.id DESC")
    List<Book> findBooksSortedByLikes(
            @Param("keyword") String keyword,
            @Param("doneStatus") BookStatus doneStatus,
            Pageable pageable
    );

    @Cacheable("books-rating")
    @Query("SELECT b FROM Book b" + VISIBLE_AND_KEYWORD
            + " ORDER BY (SELECT COALESCE(AVG(r.rating), 0.0) FROM Review r WHERE r.book.id = b.id) DESC, b.id DESC")
    List<Book> findBooksSortedByRating(
            @Param("keyword") String keyword,
            @Param("doneStatus") BookStatus doneStatus,
            Pageable pageable
    );

    @Query("SELECT b FROM Book b WHERE b.publishedBy = :userId AND b.isAiGenerated = true ORDER BY b.publishedDate DESC")
    List<Book> findMyGeneratedBooks(@Param("userId") Long userId, Limit limit);

    @Query("SELECT b FROM Book b WHERE " + VISIBLE + " ORDER BY b.publishedDate DESC, b.id DESC")
    List<Book> findPublicBooks(@Param("doneStatus") BookStatus doneStatus, Limit limit);

    /** 한 작가의 책 — 목록에 보이는 책만, 최신순 (작가 프로필) */
    @Query("SELECT b FROM Book b WHERE b.publishedBy = :authorId AND " + VISIBLE + " ORDER BY b.id DESC")
    List<Book> findVisibleByAuthor(@Param("authorId") Long authorId,
                                   @Param("doneStatus") BookStatus doneStatus, Limit limit);

    /** 내가 좋아요한 책 (최근에 누른 것부터) — 다른 사람 책은 목록에 보이는 것만, 내 책은 그대로 */
    @Query("SELECT b FROM Book b, BookLike l WHERE l.bookId = b.id AND l.userId = :userId"
            + " AND (" + VISIBLE + " OR b.publishedBy = :userId) ORDER BY l.id DESC")
    List<Book> findLikedBooks(@Param("userId") Long userId, @Param("doneStatus") BookStatus doneStatus, Limit limit);

    /** 같은 작가의 다른 책 — 목록에 보이는 책만, 좋아요·조회수가 많은 순 (추천용) */
    @Query("SELECT b FROM Book b WHERE b.publishedBy = :authorId AND b.id <> :exceptId AND " + VISIBLE
            + " ORDER BY b.likeCount DESC, b.viewCount DESC, b.id DESC")
    List<Book> findOtherBooksByAuthor(@Param("authorId") Long authorId, @Param("exceptId") Long exceptId,
                                      @Param("doneStatus") BookStatus doneStatus, Limit limit);

    /** 같은 장르의 다른 책 — 목록에 보이는 책만, 좋아요·조회수가 많은 순 (추천용) */
    @Query("SELECT b FROM Book b WHERE b.genre = :genre AND b.id <> :exceptId AND " + VISIBLE
            + " ORDER BY b.likeCount DESC, b.viewCount DESC, b.id DESC")
    List<Book> findOtherBooksByGenre(@Param("genre") String genre, @Param("exceptId") Long exceptId,
                                     @Param("doneStatus") BookStatus doneStatus, Limit limit);

    /** 이 책을 이어 쓴 다음 편들 (공개·완성된 것만, 쓴 순서대로) */
    @Query("SELECT b FROM Book b WHERE b.parentBookId = :parentId AND " + VISIBLE + " ORDER BY b.id ASC")
    List<Book> findSequels(@Param("parentId") Long parentId, @Param("doneStatus") BookStatus doneStatus, Limit limit);

    /** 여러 책의 다음 편을 한 번에 (시리즈 모아 보기 — 한 단계씩 내려간다) */
    @Query("SELECT b FROM Book b WHERE b.parentBookId IN :parentIds AND " + VISIBLE + " ORDER BY b.id ASC")
    List<Book> findSequelsOf(@Param("parentIds") Collection<Long> parentIds,
                             @Param("doneStatus") BookStatus doneStatus, Limit limit);

    /** [앞 편 id, 다음 편 id, 다음 편을 쓴 사람] — 주어진 책들을 이어 쓴 완성된 다음 편 */
    @Query("SELECT b.parentBookId, b.id, b.publishedBy FROM Book b"
            + " WHERE b.parentBookId IN :parentIds AND b.status = :doneStatus")
    List<Object[]> findSequelLinks(@Param("parentIds") Collection<Long> parentIds,
                                   @Param("doneStatus") BookStatus doneStatus);

    /** 앞 편이 삭제될 때 다음 편들을 독립된 책으로 돌린다 */
    @Modifying
    @Transactional
    @Query("UPDATE Book b SET b.parentBookId = null WHERE b.parentBookId = :parentId")
    int detachSequels(@Param("parentId") Long parentId);

    @Query("SELECT b FROM Book b WHERE b.publishedBy IN :userIds AND " + VISIBLE
            + " ORDER BY b.publishedDate DESC, b.id DESC")
    List<Book> findFeedBooks(@Param("userIds") List<Long> userIds,
                             @Param("doneStatus") BookStatus doneStatus, Limit limit);

    @Query("SELECT b FROM Book b WHERE b.status = :status AND b.coverImageUrl IS NULL")
    List<Book> findByStatusAndNoCover(@Param("status") BookStatus status);

    // ── 생성 상태 관리 ──────────────────────────────────────────────────────

    /**
     * 현재 상태가 from 중 하나일 때만 to 로 전환한다 (조건부 상태 전이).
     * @return 변경된 행 수 — 0이면 이미 다른 경로(복구 작업·삭제 등)에서 상태가 바뀐 것
     */
    @Modifying
    @Transactional
    @Query("UPDATE Book b SET b.status = :to WHERE b.id = :id AND b.status IN :from")
    int transitionStatus(@Param("id") Long id,
                         @Param("from") Collection<BookStatus> from,
                         @Param("to") BookStatus to);

    /** GENERATING 상태일 때만 생성된 제목·본문을 저장한다. */
    @Modifying
    @Transactional
    @Query("UPDATE Book b SET b.title = :title, b.content = :content"
            + " WHERE b.id = :id AND b.status = com.remon.book.entity.BookStatus.GENERATING")
    int saveGeneratedText(@Param("id") Long id, @Param("title") String title, @Param("content") String content);

    @Modifying
    @Transactional
    @Query("UPDATE Book b SET b.coverImageUrl = :url WHERE b.id = :id")
    int updateCoverImageUrl(@Param("id") Long id, @Param("url") String url);

    /**
     * FAILED 상태이고 아직 환불되지 않은 책만 환불 완료로 표시한다.
     * 행 잠금 + 조건부 UPDATE 로 동시에 여러 경로에서 호출돼도 1번만 1을 반환한다.
     */
    @Modifying
    @Transactional
    @Query("UPDATE Book b SET b.lemonRefunded = true"
            + " WHERE b.id = :id AND b.status = com.remon.book.entity.BookStatus.FAILED AND b.lemonRefunded = false")
    int markLemonRefunded(@Param("id") Long id);

    @Query("SELECT b.publishedBy FROM Book b WHERE b.id = :id")
    Optional<Long> findPublisherId(@Param("id") Long id);

    @Query("SELECT b.status FROM Book b WHERE b.id = :id")
    Optional<BookStatus> findStatusById(@Param("id") Long id);

    /** threshold 이전에 생성 요청됐는데 아직 끝나지 않은 책 (서버 재시작 등으로 멈춘 작업) */
    @Query("SELECT b.id FROM Book b WHERE b.status IN :statuses AND (b.createdAt IS NULL OR b.createdAt < :threshold)")
    List<Long> findStaleIds(@Param("statuses") Collection<BookStatus> statuses,
                            @Param("threshold") LocalDateTime threshold);

    // ── 기타 갱신 ───────────────────────────────────────────────────────────

    @Modifying
    @Transactional
    @Query("UPDATE Book b SET b.viewCount = b.viewCount + 1 WHERE b.id = :bookId")
    void incrementViewCount(@Param("bookId") Long bookId);

    @Modifying
    @Transactional
    @Query("UPDATE Book b SET b.likeCount = b.likeCount + 1 WHERE b.id = :bookId")
    void incrementLikeCount(@Param("bookId") Long bookId);

    @Modifying
    @Transactional
    @Query("UPDATE Book b SET b.likeCount = b.likeCount - 1 WHERE b.id = :bookId AND b.likeCount > 0")
    void decrementLikeCount(@Param("bookId") Long bookId);

    /** 탈퇴하는 사람이 눌렀던 좋아요만큼 각 책의 좋아요 수를 줄인다 (좋아요 기록을 지우기 전에 호출) */
    @Modifying
    @Transactional
    @Query("UPDATE Book b SET b.likeCount = b.likeCount - 1 WHERE b.likeCount > 0"
            + " AND b.id IN (SELECT l.bookId FROM BookLike l WHERE l.userId = :userId)")
    void decrementLikeCountsOf(@Param("userId") Long userId);

    /** 신고가 쌓인 책을 목록에서 가리거나(true) 다시 보이게(false) 한다 — 순위 캐시도 비운다 */
    @Modifying
    @Transactional
    @CacheEvict(value = {"books-rating", "books-views"}, allEntries = true)
    @Query("UPDATE Book b SET b.reportHidden = :hidden WHERE b.id = :id AND b.reportHidden <> :hidden")
    int setReportHidden(@Param("id") Long id, @Param("hidden") boolean hidden);

    // ── 관리자 통계 ─────────────────────────────────────────────────────────

    /** [만든 사람 id, 책 수] — 가입자 목록에 붙일 책 수 */
    @Query("SELECT b.publishedBy, COUNT(b) FROM Book b WHERE b.publishedBy IN :userIds GROUP BY b.publishedBy")
    List<Object[]> countBooksByPublishers(@Param("userIds") Collection<Long> userIds);

    long countByCreatedAtGreaterThanEqual(LocalDateTime since);

    long countByStatusAndCreatedAtGreaterThanEqual(BookStatus status, LocalDateTime since);

    long countByStatusIn(Collection<BookStatus> statuses);

    long countByReportHiddenTrue();

    /** 관리자가 비공개로 돌린 책 (최근 것부터) */
    List<Book> findByAdminHiddenTrueOrderByIdDesc();

    @Query("SELECT b.likeCount FROM Book b WHERE b.id = :id")
    Optional<Long> findLikeCount(@Param("id") Long id);

    @Modifying
    @Transactional
    @Query("UPDATE Book b SET b.author = :newNickname WHERE b.publishedBy = :userId")
    void updateAuthorByPublishedBy(@Param("userId") Long userId, @Param("newNickname") String newNickname);
}
