package com.remon.user.dto;

/** 재발급 응답 — 리프레시 토큰도 매번 새로 바뀌므로 클라이언트는 둘 다 저장해야 한다 */
public record AccessTokenResponse(String accessToken, String refreshToken) {
}
