package com.remon.user.dto;

import com.remon.user.entity.Avatar;
import com.remon.user.entity.User;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;

/** 계정 정보 응답 — 엔티티를 그대로 내보내지 않기 위한 DTO (비밀번호·provider 정보 제외) */
@Getter
@Builder
@AllArgsConstructor
public class MeResponse {
    private Long id;
    private String email;
    private String nickname;
    private String avatar;
    private String role;

    public static MeResponse from(User user) {
        return MeResponse.builder()
                .id(user.getId())
                .email(user.getEmail())
                .nickname(user.getNickname())
                .avatar(Avatar.orDefault(user.getAvatar()))
                .role(user.getRole().name())
                .build();
    }
}
