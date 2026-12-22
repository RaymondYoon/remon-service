package com.remon.user.entity;

import java.util.Set;

/**
 * 프로필 캐릭터 — 클라이언트(웹·앱)가 같은 키로 그림을 그린다.
 * DB 에는 키 문자열만 저장하고, 선택하지 않은 사용자(null)는 기본 레몬으로 표시한다.
 */
public final class Avatar {

    public static final String DEFAULT = "lemon";

    private static final Set<String> KEYS = Set.of(
            DEFAULT, "cat", "bear", "rabbit", "fox", "penguin", "frog", "chick", "panda", "koala", "owl");

    private Avatar() { }

    public static boolean isValid(String key) {
        return key != null && KEYS.contains(key);
    }

    /** 저장된 값이 없거나 알 수 없는 값이면 기본 레몬 */
    public static String orDefault(String key) {
        return isValid(key) ? key : DEFAULT;
    }
}
