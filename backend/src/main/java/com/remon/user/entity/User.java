package com.remon.user.entity;

import jakarta.persistence.*;
import lombok.*;
import org.springframework.data.annotation.CreatedDate;
import org.springframework.data.jpa.domain.support.AuditingEntityListener;

import java.time.LocalDateTime;

@Entity
@Table(name = "user")
@EntityListeners(AuditingEntityListener.class)
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@AllArgsConstructor
@Builder
public class User {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, unique = true)
    private String email;

    private String password;

    @Column(nullable = false)
    private String provider;

    private String providerId;

    private String nickname;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private Role role;

    @CreatedDate
    @Column(updatable = false)
    private LocalDateTime created_at;

    @Builder.Default
    private boolean emailVerified = false;

    private LocalDateTime nicknameChangedAt;

    @Builder.Default
    private int nicknameChangeCount = 0;

    public void updateNickname(String nickname) {
        this.nickname = nickname;
        this.nicknameChangedAt = LocalDateTime.now();
        this.nicknameChangeCount = this.nicknameChangeCount + 1;
    }

    public void changePassword(String encodedPassword) {
        this.password = encodedPassword;
    }

    public void resetNicknameCountAndUpdate(String nickname) {
        this.nickname = nickname;
        this.nicknameChangedAt = LocalDateTime.now();
        this.nicknameChangeCount = 1;
    }
}
