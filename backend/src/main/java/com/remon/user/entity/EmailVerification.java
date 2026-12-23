package com.remon.user.entity;

import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDateTime;

/** 이메일 가입 인증번호 — 이메일당 1행, 코드는 해시로만 저장한다 */
@Entity
@Table(name = "email_verifications")
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@AllArgsConstructor
@Builder
public class EmailVerification {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, unique = true)
    private String email;

    @Column(name = "code_hash", nullable = false, length = 64)
    private String codeHash;

    @Column(name = "expires_at", nullable = false)
    private LocalDateTime expiresAt;

    @Column(nullable = false)
    private int attempts;

    @Column(name = "sent_at", nullable = false)
    private LocalDateTime sentAt;

    public void renew(String codeHash, LocalDateTime expiresAt, LocalDateTime now) {
        this.codeHash = codeHash;
        this.expiresAt = expiresAt;
        this.attempts = 0;
        this.sentAt = now;
    }

    public void countAttempt() {
        this.attempts++;
    }
}
