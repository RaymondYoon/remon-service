package com.remon.user.repository;

import com.remon.user.entity.OAuthCode;
import org.springframework.data.jpa.repository.JpaRepository;

import java.time.LocalDateTime;
import java.util.Optional;

public interface OAuthCodeRepository extends JpaRepository<OAuthCode, Long> {

    Optional<OAuthCode> findByCode(String code);

    void deleteByEmail(String email);

    /** 코드를 한 번만 쓸 수 있게 지운 개수를 돌려준다 (동시에 두 번 교환해도 한쪽만 1) */
    long deleteByCode(String code);

    long deleteByExpiresAtBefore(LocalDateTime now);
}
