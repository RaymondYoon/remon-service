package com.remon.user.dto;

import com.fasterxml.jackson.annotation.JsonProperty;
import lombok.Getter;
import lombok.NoArgsConstructor;

@Getter
@NoArgsConstructor
public class KakaoUserInfoResponse {

    private Long id;

    @JsonProperty("kakao_account")
    private KakaoAccount kakaoAccount;

    @JsonProperty("properties")
    private KakaoProperties properties;

    public String getEmail() {
        return kakaoAccount != null ? kakaoAccount.getEmail() : null;
    }

    /** 카카오가 "유효하고 본인 인증된 이메일"이라고 알려 준 경우만 true */
    public boolean isEmailVerified() {
        return kakaoAccount != null
                && Boolean.TRUE.equals(kakaoAccount.getIsEmailValid())
                && Boolean.TRUE.equals(kakaoAccount.getIsEmailVerified());
    }

    public String getNickname() {
        return properties != null ? properties.getNickname() : null;
    }

    @Getter
    @NoArgsConstructor
    public static class KakaoAccount {
        private String email;

        @JsonProperty("is_email_valid")
        private Boolean isEmailValid;

        @JsonProperty("is_email_verified")
        private Boolean isEmailVerified;
    }

    @Getter
    @NoArgsConstructor
    public static class KakaoProperties {
        private String nickname;
    }
}
