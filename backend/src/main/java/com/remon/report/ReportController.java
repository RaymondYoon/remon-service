package com.remon.report;

import com.remon.admin.AdminAuditService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
public class ReportController {

    private final ReportService reportService;
    private final AdminAuditService adminAuditService;

    public ReportController(ReportService reportService, AdminAuditService adminAuditService) {
        this.reportService = reportService;
        this.adminAuditService = adminAuditService;
    }

    /** 책·리뷰 신고 */
    @PostMapping("/api/reports")
    @ResponseStatus(HttpStatus.CREATED)
    public void report(@Valid @RequestBody ReportRequest request, Authentication authentication) {
        reportService.report(authentication.getName(), request);
    }

    /** 내가 한 신고 내역 */
    @GetMapping("/api/reports/my")
    public List<MyReportResponse> getMyReports(Authentication authentication) {
        return reportService.getMyReports(authentication.getName());
    }

    /** 처리 전 신고 목록 (관리자 — /api/admin/** 는 SecurityConfig 에서 ADMIN 전용) */
    @GetMapping("/api/admin/reports")
    public List<ReportResponse> getOpenReports() {
        return reportService.getOpenReports();
    }

    @PatchMapping("/api/admin/reports/{id}/resolve")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void resolve(@PathVariable Long id, Authentication authentication) {
        reportService.resolve(id);
        adminAuditService.record(authentication.getName(), "RESOLVE_REPORT", "신고 #" + id);
    }
}
