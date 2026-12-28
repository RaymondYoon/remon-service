package com.remon.user.entity;

public enum Role {
    USER,
    ADMIN,
    /** 체험 계정 — 가입 없이 둘러보는 공용 계정. 조회와 내 서재만 된다 (DemoRestrictionFilter) */
    DEMO
}
