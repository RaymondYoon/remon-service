package com.remon.review.repository;

import com.remon.review.entity.Review;
import org.springframework.data.domain.Limit;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;

public interface ReviewRepository extends JpaRepository<Review, Long> {

    /** 책의 리뷰 — 쓴 사람 정보를 같은 쿼리로 읽는다 (줄마다 따로 읽지 않게) */
    @org.springframework.data.jpa.repository.EntityGraph(attributePaths = "user")
    List<Review> findByBookIdOrderByCreatedAtDesc(Long bookId, Limit limit);

    boolean existsByBookIdAndUserId(Long bookId, Long userId);

    @Query("SELECT AVG(r.rating) FROM Review r WHERE r.book.id = :bookId")
    Double findAverageRatingByBookId(@Param("bookId") Long bookId);

    /** [책 id, 평균 별점, 리뷰 수] */
    @Query("SELECT r.book.id, AVG(r.rating), COUNT(r) FROM Review r WHERE r.book.id IN :bookIds GROUP BY r.book.id")
    List<Object[]> findAverageRatingsByBookIds(@Param("bookIds") List<Long> bookIds);

    /** [책 id, 리뷰 수] — since 이후에 쓴 것만 (이번 주 인기 책) */
    @Query("SELECT r.book.id, COUNT(r) FROM Review r WHERE r.createdAt >= :since GROUP BY r.book.id")
    List<Object[]> countReviewsSince(@Param("since") java.time.LocalDateTime since);

    void deleteByBookId(Long bookId);

    /** 탈퇴한 사람이 쓴 리뷰를 모두 지운다 */
    @org.springframework.data.jpa.repository.Modifying
    @Query("DELETE FROM Review r WHERE r.user.id = :userId")
    void deleteByUserId(@Param("userId") Long userId);
}
