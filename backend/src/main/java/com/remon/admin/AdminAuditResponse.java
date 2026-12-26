package com.remon.admin;

public record AdminAuditResponse(Long id, String adminEmail, String action, String target, String createdAt) {
}
