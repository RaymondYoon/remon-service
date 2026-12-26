package com.remon.report;

import org.springframework.data.domain.Limit;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDateTime;
import java.util.List;

public interface ReportRepository extends JpaRepository<Report, Long> {

    boolean existsByReporterIdAndTargetTypeAndTargetId(Long reporterId, ReportTargetType targetType, Long targetId);

    List<Report> findByStatusOrderByIdDesc(ReportStatus status, Limit limit);

    List<Report> findByReporterIdOrderByIdDesc(Long reporterId, Limit limit);

    List<Report> findByTargetTypeAndTargetIdAndStatus(ReportTargetType targetType, Long targetId, ReportStatus status);

    long countByTargetTypeAndTargetIdAndStatus(ReportTargetType targetType, Long targetId, ReportStatus status);

    long countByStatus(ReportStatus status);

    long countByReporterIdAndCreatedAtGreaterThanEqual(Long reporterId, LocalDateTime since);

    /** 자동 가리기에 세는 신고 수 — 가입한 지 얼마 안 된 계정(joinedBefore 이후 가입)의 신고는 세지 않는다 */
    @Query("SELECT COUNT(r) FROM Report r, User u WHERE u.id = r.reporterId"
            + " AND r.targetType = :targetType AND r.targetId = :targetId AND r.status = :status"
            + " AND (u.created_at IS NULL OR u.created_at <= :joinedBefore)")
    long countByEstablishedReporters(@Param("targetType") ReportTargetType targetType,
                                     @Param("targetId") Long targetId,
                                     @Param("status") ReportStatus status,
                                     @Param("joinedBefore") LocalDateTime joinedBefore);

    @Modifying
    @Query("DELETE FROM Report r WHERE r.reporterId = :userId")
    void deleteByReporterId(@Param("userId") Long userId);
}
