package com.remon.admin;

/** 관리자 가입자 목록 한 줄 */
public record AdminUserResponse(
        Long id,
        String email,
        String nickname,
        String avatar,
        String provider,   // local(이메일) / kakao
        String role,
        String joinedAt,   // yyyy-MM-dd (기록이 없는 예전 계정은 null)
        long bookCount,
        boolean suspended) {
}
