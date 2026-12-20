package com.remon.user.service;

import com.remon.user.repository.OAuthCodeRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.time.LocalDateTime;

/**
 * 교환되지 않고 만료된 OAuth 단기 코드(30초 유효)를 주기적으로 지운다.
 * 코드 행에는 access/refresh 토큰이 들어 있으므로 쓰이지 않은 채 DB 에 남겨 두지 않는다.
 */
@Component
public class OAuthCodeCleanupJob {

    private static final Logger log = LoggerFactory.getLogger(OAuthCodeCleanupJob.class);

    private final OAuthCodeRepository oAuthCodeRepository;
    private final Clock clock;

    public OAuthCodeCleanupJob(OAuthCodeRepository oAuthCodeRepository, Clock clock) {
        this.oAuthCodeRepository = oAuthCodeRepository;
        this.clock = clock;
    }

    @Scheduled(fixedDelayString = "${oauth.code-cleanup-interval-ms:600000}",
               initialDelayString = "${oauth.code-cleanup-interval-ms:600000}")
    @Transactional
    public void cleanUp() {
        long deleted = oAuthCodeRepository.deleteByExpiresAtBefore(LocalDateTime.now(clock));
        if (deleted > 0) {
            log.info("만료된 OAuth 코드 정리 - {}건", deleted);
        }
    }
}
