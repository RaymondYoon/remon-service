package com.remon.user.service;

import com.remon.user.entity.RefreshToken;
import com.remon.user.repository.RefreshTokenRepository;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.Optional;
import java.util.UUID;

@Service
@Transactional
public class RefreshTokenService {

    private final RefreshTokenRepository refreshTokenRepository;
    private final long refreshExpirationMs;

    public RefreshTokenService(
            RefreshTokenRepository refreshTokenRepository,
            @Value("${jwt.refresh-expiration}") long refreshExpirationMs) {
        this.refreshTokenRepository = refreshTokenRepository;
        this.refreshExpirationMs = refreshExpirationMs;
    }

    public RefreshToken createRefreshToken(String email) {
        refreshTokenRepository.deleteByEmail(email);
        refreshTokenRepository.flush();
        RefreshToken refreshToken = RefreshToken.builder()
                .email(email)
                .token(UUID.randomUUID().toString())
                .expiresAt(LocalDateTime.now().plusSeconds(refreshExpirationMs / 1000))
                .build();
        return refreshTokenRepository.save(refreshToken);
    }

    /** 교체 직후 같은 토큰으로 겹쳐 들어온 요청(여러 탭·재시도)을 받아 주는 시간 */
    private static final long ROTATION_GRACE_SECONDS = 30;

    /**
     * 리프레시 토큰을 한 번 쓰면 새 토큰으로 바꾼다 (rotation).
     * 이미 교체된 예전 토큰이 허용 시간 뒤에 다시 쓰이면 탈취로 보고 그 사용자의 토큰을 모두 지운다.
     *
     * @return 지금 유효한 토큰 (호출부가 클라이언트에 돌려줘야 한다)
     */
    @Transactional(noRollbackFor = IllegalStateException.class)
    public RefreshToken rotate(String presented) {
        if (presented == null || presented.isBlank()) {
            throw new IllegalStateException("유효하지 않은 Refresh Token입니다.");
        }
        LocalDateTime now = LocalDateTime.now();
        Optional<RefreshToken> current = refreshTokenRepository.findByToken(presented);
        if (current.isPresent()) {
            RefreshToken token = current.get();
            if (isExpired(token)) {
                refreshTokenRepository.deleteByEmail(token.getEmail());
                throw new IllegalStateException("만료된 Refresh Token입니다. 다시 로그인해주세요.");
            }
            token.rotate(UUID.randomUUID().toString(), now.plusSeconds(refreshExpirationMs / 1000), now);
            return refreshTokenRepository.save(token);
        }
        RefreshToken rotated = refreshTokenRepository.findByPreviousToken(presented)
                .orElseThrow(() -> new IllegalStateException("유효하지 않은 Refresh Token입니다."));
        if (rotated.getRotatedAt() != null && rotated.getRotatedAt().plusSeconds(ROTATION_GRACE_SECONDS).isAfter(now)) {
            return rotated; // 방금 교체됨 — 같은 새 토큰을 다시 알려 준다
        }
        refreshTokenRepository.deleteByEmail(rotated.getEmail());
        throw new IllegalStateException("이미 사용된 Refresh Token입니다. 다시 로그인해주세요.");
    }

    public Optional<RefreshToken> findByToken(String token) {
        return refreshTokenRepository.findByToken(token);
    }

    public boolean isExpired(RefreshToken refreshToken) {
        return refreshToken.getExpiresAt().isBefore(LocalDateTime.now());
    }

    public void deleteByEmail(String email) {
        refreshTokenRepository.deleteByEmail(email);
    }
}
