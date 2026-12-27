package com.remon.trending;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDate;
import java.util.List;

public interface BookDailyViewRepository extends JpaRepository<BookDailyView, Long> {

    @Modifying
    @Query("UPDATE BookDailyView v SET v.views = v.views + 1 WHERE v.bookId = :bookId AND v.viewDate = :day")
    int increment(@Param("bookId") Long bookId, @Param("day") LocalDate day);

    /** [bookId, 조회수 합] — since 부터 오늘까지 */
    @Query("SELECT v.bookId, SUM(v.views) FROM BookDailyView v WHERE v.viewDate >= :since GROUP BY v.bookId")
    List<Object[]> sumViewsSince(@Param("since") LocalDate since);

    @Modifying
    @Query("DELETE FROM BookDailyView v WHERE v.viewDate < :before")
    int deleteOlderThan(@Param("before") LocalDate before);

    @Modifying
    @Query("DELETE FROM BookDailyView v WHERE v.bookId = :bookId")
    void deleteByBookId(@Param("bookId") Long bookId);
}
