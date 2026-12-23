package com.remon.user.service;

import com.remon.user.dto.OAuthTokenResponse;

import com.remon.user.entity.OAuthCode;
import com.remon.user.repository.OAuthCodeRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.UUID;

@Service
@Transactional
public class OAuthCodeService {

    private final OAuthCodeRepository oAuthCodeRepository;

    public OAuthCodeService(OAuthCodeRepository oAuthCodeRepository) {
        this.oAuthCodeRepository = oAuthCodeRepository;
    }

    public String generateCode(String email, String accessToken, String refreshToken) {
        oAuthCodeRepository.deleteByEmail(email);
        String code = UUID.randomUUID().toString();
        LocalDateTime now = LocalDateTime.now();
        OAuthCode oAuthCode = OAuthCode.builder()
                .code(code)
                .email(email)
                .accessToken(accessToken)
                .refreshToken(refreshToken)
                .createdAt(now)
                .expiresAt(now.plusSeconds(30))
                .build();
        oAuthCodeRepository.save(oAuthCode);
        return code;
    }

    public OAuthTokenResponse exchangeCode(String code) {
        OAuthCode oAuthCode = oAuthCodeRepository.findByCode(code)
                .orElseThrow(() -> new IllegalStateException("유효하지 않은 코드입니다."));

        if (oAuthCode.getExpiresAt().isBefore(LocalDateTime.now())) {
            oAuthCodeRepository.delete(oAuthCode);
            throw new IllegalStateException("유효하지 않은 코드입니다.");
        }

        String accessToken = oAuthCode.getAccessToken();
        String refreshToken = oAuthCode.getRefreshToken();
        String email = oAuthCode.getEmail();
        // 같은 코드로 동시에 두 번 교환하는 경우를 막는다 — 실제로 지운 요청만 토큰을 받는다
        if (oAuthCodeRepository.deleteByCode(code) == 0) {
            throw new IllegalStateException("유효하지 않은 코드입니다.");
        }

        return new OAuthTokenResponse(accessToken, refreshToken, email);
    }
}
