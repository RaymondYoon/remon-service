package com.remon.block;

/** 숨긴 작가 목록 한 줄 */
public record BlockedUserResponse(Long userId, String nickname, String avatar, String blockedAt) {
}
