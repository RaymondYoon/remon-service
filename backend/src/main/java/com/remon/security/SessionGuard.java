package com.remon.security;

import com.github.benmanes.caffeine.cache.Cache;
import com.github.benmanes.caffeine.cache.Caffeine;
import com.remon.user.entity.User;
import com.remon.user.repository.UserRepository;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.time.Duration;

/**
 * 이미 발급한 액세스 토큰을 만료 전에 끊는다.
 * 토큰에는 발급 시점의 세대(User.tokenVersion)가 들어 있고, 계정의 지금 세대와 다르면 거절한다.
 * 탈퇴한 계정·정지된 계정의 토큰도 여기서 걸러진다.
 * (요청마다 DB 를 읽지 않도록 세대를 1분 동안 기억한다 — 끊을 때는 기억한 값을 바로 바꾼다)
 */
@Component
public class SessionGuard {

    private static final int NO_ACCOUNT = -1;

    private final UserRepository userRepository;
    private final Cache<String, Integer> versions = Caffeine.newBuilder()
            .expireAfterWrite(Duration.ofMinutes(1))
            .maximumSize(50_000)
            .build();

    public SessionGuard(UserRepository userRepository) {
        this.userRepository = userRepository;
    }

    /** 이 토큰이 아직 쓸 수 있는 세대인지 */
    public boolean isCurrent(String email, int tokenVersion) {
        Integer current = versions.get(email,
                key -> userRepository.findByEmail(key).filter(user -> !user.isSuspended())
                        .map(User::getTokenVersion).orElse(NO_ACCOUNT));
        return current != null && current == tokenVersion;
    }

    /** 이 계정으로 발급한 액세스 토큰을 모두 끊는다 */
    @Transactional
    public void revokeAll(String email) {
        userRepository.findByEmail(email).ifPresent(user -> {
            user.revokeTokens();
            versions.put(email, user.getTokenVersion());
        });
    }

    /** 계정이 지워졌거나 정지됐다 — 남은 토큰을 바로 거절한다 */
    public void accountDeleted(String email) {
        versions.put(email, NO_ACCOUNT);
    }

    /** 기억해 둔 값을 버린다 (정지 해제 — 다음 요청에서 DB 를 다시 읽는다) */
    public void forget(String email) {
        versions.invalidate(email);
    }
}
