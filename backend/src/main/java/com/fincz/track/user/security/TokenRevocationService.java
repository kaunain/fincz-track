package com.fincz.track.user.security;

import com.github.benmanes.caffeine.cache.Cache;
import com.github.benmanes.caffeine.cache.Caffeine;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.time.Duration;

/**
 * In-memory JWT revocation list backed by Caffeine.
 * Revoked token JTIs are retained until the configured JWT expiration window elapses.
 */
@Service
public class TokenRevocationService {

    private final Cache<String, Boolean> revokedJtis;

    public TokenRevocationService(@Value("${fincz.jwt.expiration-ms:86400000}") long expirationMs) {
        this.revokedJtis = Caffeine.newBuilder()
                .expireAfterWrite(Duration.ofMillis(Math.max(expirationMs, 60_000L)))
                .maximumSize(50_000)
                .build();
    }

    public void revoke(String jti) {
        if (jti != null && !jti.isBlank()) {
            revokedJtis.put(jti, Boolean.TRUE);
        }
    }

    public boolean isRevoked(String jti) {
        return jti != null && Boolean.TRUE.equals(revokedJtis.getIfPresent(jti));
    }
}
