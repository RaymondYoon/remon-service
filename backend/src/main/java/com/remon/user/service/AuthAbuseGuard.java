package com.remon.user.service;

import com.github.benmanes.caffeine.cache.Cache;
import com.github.benmanes.caffeine.cache.Caffeine;
import com.remon.exception.BusinessException;
import com.remon.exception.ErrorCode;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import java.time.Duration;
import java.util.Locale;
import java.util.concurrent.atomic.AtomicInteger;

/**
 * 로그인 무차별 대입과 대량 가입을 막는다 (IP 기준 요청 한도와는 별개).
 *  - 로그인: 같은 이메일에 같은 IP 가 15분 동안 10번 틀리면, 또는 그 이메일에 모두 합쳐 50번 틀리면 15분 동안 막는다
 *    (가입하지 않은 이메일도 똑같이 센다 — 가입 여부를 알려 주지 않는다)
 *  - 가입: 같은 IP 에서 하루에 정해진 수(signup.max-per-ip-per-day)까지만
 * 횟수는 서버 메모리에 둔다 (서버가 다시 뜨면 처음부터).
 */
@Component
public class AuthAbuseGuard {

    static final int MAX_FAILURES_PER_IP = 10;
    static final int MAX_FAILURES_PER_EMAIL = 50;
    private static final Duration LOGIN_WINDOW = Duration.ofMinutes(15);

    private final Cache<String, AtomicInteger> loginFailures = Caffeine.newBuilder()
            .expireAfterWrite(LOGIN_WINDOW).maximumSize(200_000).build();
    private final Cache<String, AtomicInteger> signups = Caffeine.newBuilder()
            .expireAfterWrite(Duration.ofDays(1)).maximumSize(200_000).build();
    private final int maxSignupsPerIp;

    public AuthAbuseGuard(@Value("${signup.max-per-ip-per-day:10}") int maxSignupsPerIp) {
        this.maxSignupsPerIp = maxSignupsPerIp;
    }

    /** 로그인을 시도해도 되는지 — 막힌 상태면 429 */
    public void checkLogin(String email, String ip) {
        if (count(loginFailures, pairKey(email, ip)) >= MAX_FAILURES_PER_IP
                || count(loginFailures, emailKey(email)) >= MAX_FAILURES_PER_EMAIL) {
            throw new BusinessException(ErrorCode.TOO_MANY_REQUESTS,
                    "로그인을 여러 번 실패했어요. 15분 뒤에 다시 시도해 주세요.");
        }
    }

    public void loginFailed(String email, String ip) {
        increment(loginFailures, pairKey(email, ip));
        increment(loginFailures, emailKey(email));
    }

    public void loginSucceeded(String email, String ip) {
        loginFailures.invalidate(pairKey(email, ip));
    }

    /** 이 IP 에서 더 가입해도 되는지 — 넘었으면 429 */
    public void checkSignup(String ip) {
        if (count(signups, String.valueOf(ip)) >= maxSignupsPerIp) {
            throw new BusinessException(ErrorCode.TOO_MANY_REQUESTS,
                    "같은 곳에서 가입이 너무 많아요. 내일 다시 시도해 주세요.");
        }
    }

    public void signupSucceeded(String ip) {
        increment(signups, String.valueOf(ip));
    }

    private static int count(Cache<String, AtomicInteger> cache, String key) {
        AtomicInteger value = cache.getIfPresent(key);
        return value == null ? 0 : value.get();
    }

    private static void increment(Cache<String, AtomicInteger> cache, String key) {
        cache.get(key, k -> new AtomicInteger()).incrementAndGet();
    }

    private static String emailKey(String email) {
        return email == null ? "" : email.trim().toLowerCase(Locale.ROOT);
    }

    private static String pairKey(String email, String ip) {
        return emailKey(email) + "|" + ip;
    }
}
