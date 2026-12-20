package com.remon.book.service;

import com.github.benmanes.caffeine.cache.Cache;
import com.github.benmanes.caffeine.cache.Caffeine;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import java.time.Duration;

/**
 * 조회수 중복 집계 방지.
 * 같은 열람자(로그인 사용자는 이메일, 비로그인은 IP)가 같은 책을 일정 시간 안에 다시 열면 조회수를 올리지 않는다.
 * (새로고침·상세→읽기 화면 이동마다 조회수가 올라 조회수순 정렬이 왜곡되던 문제)
 *
 * 기록은 만료되는 인메모리 캐시에 둔다 — 인스턴스가 재시작되면 초기화되지만 조회수 왜곡 방지 목적에는 충분하다.
 */
@Component
public class ViewCountGuard {

    private static final long MAX_TRACKED_VIEWS = 50_000;

    private final Cache<String, Boolean> recentViews;

    public ViewCountGuard(@Value("${book.view.dedupe-hours:24}") long dedupeHours) {
        this.recentViews = Caffeine.newBuilder()
                .expireAfterWrite(Duration.ofHours(dedupeHours))
                .maximumSize(MAX_TRACKED_VIEWS)
                .build();
    }

    /**
     * @param viewerKey 열람자 식별 값 — null/빈 값이면 식별할 수 없으므로 항상 집계한다
     * @return 이번 조회를 조회수에 반영해야 하면 true
     */
    public boolean shouldCount(Long bookId, String viewerKey) {
        if (viewerKey == null || viewerKey.isBlank()) {
            return true;
        }
        return recentViews.asMap().putIfAbsent(bookId + ":" + viewerKey, Boolean.TRUE) == null;
    }
}
