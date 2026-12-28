package com.remon.security;

import org.springframework.security.authentication.AnonymousAuthenticationToken;
import org.springframework.security.core.Authentication;

/** 컨트롤러에서 "로그인했으면 그 이메일, 아니면 null" 을 한 가지 방법으로 얻는다 (비로그인도 열리는 API 용) */
public final class CurrentUser {

    private CurrentUser() {
    }

    public static String emailOrNull(Authentication authentication) {
        if (authentication == null || !authentication.isAuthenticated()
                || authentication instanceof AnonymousAuthenticationToken) {
            return null;
        }
        return authentication.getName();
    }
}
