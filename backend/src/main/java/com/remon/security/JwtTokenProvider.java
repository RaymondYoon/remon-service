package com.remon.security;

import io.jsonwebtoken.JwtException;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.io.Decoders;
import io.jsonwebtoken.security.Keys;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import javax.crypto.SecretKey;
import java.util.Date;

@Component
public class JwtTokenProvider {

    private final SecretKey key;
    private final long expiration;

    public JwtTokenProvider(
            @Value("${jwt.secret}") String secret,
            @Value("${jwt.expiration}") long expiration) {
        this.key = Keys.hmacShaKeyFor(Decoders.BASE64.decode(secret));
        this.expiration = expiration;
    }

    public String generateToken(String email, String role) {
        return generateToken(email, role, 0);
    }

    /** @param tokenVersion 발급 시점의 User.tokenVersion — 이후 값이 올라가면 이 토큰은 거절된다 (SessionGuard) */
    public String generateToken(String email, String role, int tokenVersion) {
        return generateToken(email, role, tokenVersion, expiration);
    }

    /** 유효 시간을 직접 정해 발급한다 (체험 계정 — 리프레시 토큰 없이 조금 길게) */
    public String generateToken(String email, String role, int tokenVersion, long expirationMillis) {
        Date now = new Date();
        return Jwts.builder()
                .subject(email)
                .claim("role", role)
                .claim("ver", tokenVersion)
                .issuedAt(now)
                .expiration(new Date(now.getTime() + expirationMillis))
                .signWith(key)
                .compact();
    }

    public boolean validateToken(String token) {
        try {
            Jwts.parser().verifyWith(key).build().parseSignedClaims(token);
            return true;
        } catch (JwtException | IllegalArgumentException e) {
            return false;
        }
    }

    public String getEmail(String token) {
        return Jwts.parser().verifyWith(key).build()
                .parseSignedClaims(token).getPayload().getSubject();
    }

    /** 토큰에 담긴 세대 (이 값이 없던 예전 토큰은 0) */
    public int getTokenVersion(String token) {
        Integer version = Jwts.parser().verifyWith(key).build()
                .parseSignedClaims(token).getPayload().get("ver", Integer.class);
        return version == null ? 0 : version;
    }

    public String getRole(String token) {
        return Jwts.parser().verifyWith(key).build()
                .parseSignedClaims(token).getPayload().get("role", String.class);
    }
}
