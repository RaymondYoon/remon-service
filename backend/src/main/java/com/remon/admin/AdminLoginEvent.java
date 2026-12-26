package com.remon.admin;

/** 관리자 계정으로 로그인했다 */
public record AdminLoginEvent(String email, String ip) {
}
