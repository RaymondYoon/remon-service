package com.remon.report;

import org.springframework.data.domain.Limit;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;

public interface ReportRepository extends JpaRepository<Report, Long> {

    boolean existsByReporterIdAndTargetTypeAndTargetId(Long reporterId, ReportTargetType targetType, Long targetId);

    List<Report> findByStatusOrderByIdDesc(ReportStatus status, Limit limit);

    List<Report> findByReporterIdOrderByIdDesc(Long reporterId, Limit limit);

    List<Report> findByTargetTypeAndTargetIdAndStatus(ReportTargetType targetType, Long targetId, ReportStatus status);

    long countByTargetTypeAndTargetIdAndStatus(ReportTargetType targetType, Long targetId, ReportStatus status);

    long countByStatus(ReportStatus status);

    @Modifying
    @Query("DELETE FROM Report r WHERE r.reporterId = :userId")
    void deleteByReporterId(@Param("userId") Long userId);
}
