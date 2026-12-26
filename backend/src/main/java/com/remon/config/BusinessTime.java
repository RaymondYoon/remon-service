package com.remon.config;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import java.time.Clock;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneId;

/**
 * 서비스 기준 시간대(기본 Asia/Seoul)의 "오늘".
 * 서버(JVM) 시간대가 UTC 여도 레몬 일일 충전·발행일 같은 날짜 계산은 서비스 시간대 자정을 기준으로 한다.
 */
@Component
public class BusinessTime {

    private final Clock clock;

    public BusinessTime(Clock clock, @Value("${app.business-zone:Asia/Seoul}") String businessZone) {
        this.clock = clock.withZone(ZoneId.of(businessZone));
    }

    public LocalDate today() {
        return LocalDate.now(clock);
    }

    /** 서비스 시간대의 오늘 0시 — created_at 처럼 서버 시간대로 저장된 시각과 비교할 수 있게 서버 시간대 값으로 돌려준다 */
    public LocalDateTime startOfToday() {
        return today().atStartOfDay(clock.getZone())
                .withZoneSameInstant(ZoneId.systemDefault())
                .toLocalDateTime();
    }
}
