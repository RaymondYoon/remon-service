package com.remon.admin;

import jakarta.persistence.*;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;

/** 관리자가 한 일 한 줄 (로그인, 삭제, 신고 처리 등) */
@Entity
@Table(name = "admin_audit_logs")
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class AdminAuditLog {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "admin_email", nullable = false)
    private String adminEmail;

    @Column(nullable = false, length = 40)
    private String action;

    private String target;

    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;

    public AdminAuditLog(String adminEmail, String action, String target) {
        this.adminEmail = adminEmail;
        this.action = action;
        this.target = target;
        this.createdAt = LocalDateTime.now();
    }
}
