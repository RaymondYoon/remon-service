package com.remon.aiusage;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;

public interface BookGenerationLogRepository extends JpaRepository<BookGenerationLog, Long> {

    List<BookGenerationLog> findTop30ByOrderByIdDesc();

    @Modifying
    @Query("DELETE FROM BookGenerationLog g WHERE g.bookId = :bookId")
    void deleteByBookId(@Param("bookId") Long bookId);
}
