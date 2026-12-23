package com.remon.user.entity;

import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDateTime;

@Entity
@Table(name = "refresh_tokens")
@Getter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class RefreshToken {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, unique = true)
    private String email;

    @Column(nullable = false, unique = true)
    private String token;

    @Column(nullable = false)
    private LocalDateTime expiresAt;

    /** 직전에 쓰던 토큰 — 교체 직후 잠깐 겹치는 요청을 받아 주고, 그 뒤에 다시 쓰이면 탈취로 본다 */
    @Column(name = "previous_token")
    private String previousToken;

    @Column(name = "rotated_at")
    private LocalDateTime rotatedAt;

    public void rotate(String newToken, LocalDateTime newExpiresAt, LocalDateTime now) {
        this.previousToken = this.token;
        this.token = newToken;
        this.expiresAt = newExpiresAt;
        this.rotatedAt = now;
    }
}
