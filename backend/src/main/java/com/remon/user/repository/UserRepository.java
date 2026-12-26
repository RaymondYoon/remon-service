package com.remon.user.repository;

import com.remon.exception.UserNotFoundException;
import com.remon.user.entity.User;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDateTime;
import java.util.Optional;

public interface UserRepository extends JpaRepository<User, Long> {
    Optional<User> findByEmail(String email);

    /** 이메일로 사용자 조회 — 없으면 UserNotFoundException(404) */
    default User getByEmail(String email) {
        return findByEmail(email).orElseThrow(UserNotFoundException::new);
    }

    Optional<User> findByProviderAndProviderId(String provider, String providerId);
    boolean existsByEmail(String email);
    boolean existsByNickname(String nickname);

    /** since 이후에 가입한 사람 수 (관리자 통계) */
    @Query("SELECT COUNT(u) FROM User u WHERE u.created_at >= :since")
    long countCreatedSince(@Param("since") LocalDateTime since);
}
