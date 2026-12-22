package com.remon.user.dto;

import lombok.Builder;
import lombok.Getter;

@Getter
@Builder
public class LoginResponse {
    private Long id;
    private String email;
    private String nickname;
    private String avatar;
    private String role;
    private String accessToken;
    private String refreshToken;
}
