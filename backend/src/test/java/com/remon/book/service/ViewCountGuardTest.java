package com.remon.book.service;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;

class ViewCountGuardTest {

    private final ViewCountGuard guard = new ViewCountGuard(24);

    @Test
    @DisplayName("같은 열람자가 같은 책을 다시 열면 한 번만 집계한다")
    void 같은_열람자_같은_책() {
        assertThat(guard.shouldCount(1L, "u:a@test.com")).isTrue();
        assertThat(guard.shouldCount(1L, "u:a@test.com")).isFalse();
    }

    @Test
    @DisplayName("열람자가 다르거나 책이 다르면 각각 집계한다")
    void 다른_열람자_다른_책() {
        assertThat(guard.shouldCount(1L, "u:a@test.com")).isTrue();
        assertThat(guard.shouldCount(1L, "ip:1.2.3.4")).isTrue();
        assertThat(guard.shouldCount(2L, "u:a@test.com")).isTrue();
    }

    @Test
    @DisplayName("열람자를 식별할 수 없으면 항상 집계한다")
    void 식별_불가() {
        assertThat(guard.shouldCount(1L, null)).isTrue();
        assertThat(guard.shouldCount(1L, null)).isTrue();
        assertThat(guard.shouldCount(1L, " ")).isTrue();
    }
}
