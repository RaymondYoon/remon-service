package com.remon.library.repository;

import com.remon.library.entity.ReadingStatus;
import com.remon.library.entity.UserBook;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

public interface UserBookRepository extends JpaRepository<UserBook, Long> {

    boolean existsByUserIdAndBookId(Long userId, Long bookId);

    /** 내 서재 — 책 정보를 같은 쿼리로 읽는다 (줄마다 따로 읽지 않게) */
    @org.springframework.data.jpa.repository.EntityGraph(attributePaths = "book")
    List<UserBook> findByUserId(Long userId);

    List<UserBook> findByUserIdAndStatusIn(Long userId, Collection<ReadingStatus> statuses);

    Optional<UserBook> findByUserIdAndBookId(Long userId, Long bookId);

    void deleteByUserId(Long userId);

    void deleteByBookId(Long bookId);

    /** [책 id, 상태, 사람 수] — 읽기 시작했거나 다 읽은 사람 (작가 본인·체험 계정 제외) — 내 책의 완독률 */
    @Query("SELECT ub.book.id, ub.status, COUNT(ub) FROM UserBook ub"
            + " WHERE ub.book.id IN :bookIds AND ub.user.id <> :authorId AND ub.status IN :statuses"
            + " AND ub.user.role <> com.remon.user.entity.Role.DEMO"
            + " GROUP BY ub.book.id, ub.status")
    List<Object[]> countReadersByBookIds(@Param("bookIds") Collection<Long> bookIds,
                                         @Param("authorId") Long authorId,
                                         @Param("statuses") Collection<ReadingStatus> statuses);
}
