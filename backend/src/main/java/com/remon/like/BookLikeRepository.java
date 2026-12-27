package com.remon.like;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface BookLikeRepository extends JpaRepository<BookLike, Long> {

    boolean existsByBookIdAndUserId(Long bookId, Long userId);

    /** @return 지운 행 수 (0 이면 원래 좋아요가 없었던 것) */
    @Modifying
    @Query("DELETE FROM BookLike l WHERE l.bookId = :bookId AND l.userId = :userId")
    int deleteLike(@Param("bookId") Long bookId, @Param("userId") Long userId);

    /** [bookId, 좋아요 수] — since 이후에 눌린 것만 (이번 주 인기 책) */
    @Query("SELECT l.bookId, COUNT(l) FROM BookLike l WHERE l.createdAt >= :since GROUP BY l.bookId")
    java.util.List<Object[]> countLikesSince(@Param("since") java.time.LocalDateTime since);

    @Modifying
    @Query("DELETE FROM BookLike l WHERE l.bookId = :bookId")
    void deleteByBookId(@Param("bookId") Long bookId);

    @Modifying
    @Query("DELETE FROM BookLike l WHERE l.userId = :userId")
    void deleteByUserId(@Param("userId") Long userId);
}
