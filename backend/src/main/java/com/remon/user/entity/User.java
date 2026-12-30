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

    /** 프로필 캐릭터 키 (null = 기본 레몬) — {@link Avatar} */
    @Column(length = 20)
    private String avatar;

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

    /** 액세스 토큰 세대 — 올리면 그 전에 발급한 토큰이 모두 끊긴다 (비밀번호 변경·로그아웃) */
    @Builder.Default
    @Column(name = "token_version", nullable = false, columnDefinition = "int default 0 not null")
    private int tokenVersion = 0;

    /** 관리자가 정지한 시각 (null = 정상) — 정지된 계정은 로그인할 수 없다 */
    @Column(name = "suspended_at")
    private LocalDateTime suspendedAt;

    public boolean isSuspended() {
        return suspendedAt != null;
    }

    public void suspend() {
        if (suspendedAt == null) this.suspendedAt = LocalDateTime.now();
    }

    public void unsuspend() {
        this.suspendedAt = null;
    }

    public void revokeTokens() {
        this.tokenVersion = this.tokenVersion + 1;
    }

    public void updateNickname(String nickname) {
        this.nickname = nickname;
        this.nicknameChangedAt = LocalDateTime.now();
        this.nicknameChangeCount = this.nicknameChangeCount + 1;
    }

    /** 관리자가 바꾸는 닉네임 — 본인의 주 2회 변경 횟수에는 넣지 않는다 */
    public void changeNicknameByAdmin(String nickname) {
        this.nickname = nickname;
    }

    public void updateAvatar(String avatar) {
        this.avatar = avatar;
    }

    /** 이메일 가입 계정에 카카오 계정을 묶는다 — 비밀번호는 그대로라 이메일 로그인도 계속 된다 */
    public void linkKakao(String kakaoProviderId) {
        this.provider = "kakao";
        this.providerId = kakaoProviderId;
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
