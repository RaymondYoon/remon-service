package com.remon.admin;

import lombok.RequiredArgsConstructor;
import org.springframework.context.event.EventListener;
import org.springframework.data.domain.Limit;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.format.DateTimeFormatter;
import java.util.List;

/** 관리자가 한 일을 남긴다 — 계정이 도용됐을 때 무엇을 했는지 되짚을 수 있게 */
@Service
@RequiredArgsConstructor
public class AdminAuditService {

    private static final DateTimeFormatter TIME = DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm");

    private final AdminAuditLogRepository repository;

    @Transactional
    public void record(String adminEmail, String action, String target) {
        // target 칸은 255자 — 책 제목처럼 긴 값이 붙어도 넘치지 않게 자른다
        String safe = target != null && target.length() > 255 ? target.substring(0, 255) : target;
        repository.save(new AdminAuditLog(adminEmail, action, safe));
    }

    @EventListener
    @Transactional
    public void onAdminLogin(AdminLoginEvent event) {
        record(event.email(), "LOGIN", "IP " + event.ip());
    }

    /** 최근 기록 50개 */
    @Transactional(readOnly = true)
    public List<AdminAuditResponse> recent() {
        return repository.findAllByOrderByIdDesc(Limit.of(50)).stream()
                .map(l -> new AdminAuditResponse(l.getId(), l.getAdminEmail(), l.getAction(), l.getTarget(),
                        l.getCreatedAt().format(TIME)))
                .toList();
    }
}
