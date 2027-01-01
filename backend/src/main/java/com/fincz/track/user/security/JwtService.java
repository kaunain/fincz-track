package com.fincz.track.user.security;

import io.jsonwebtoken.Claims;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import java.nio.charset.StandardCharsets;
import java.util.Date;
import java.util.Map;
import java.util.UUID;
import javax.crypto.SecretKey;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

@Service
public class JwtService {

    private final SecretKey key;
    private final long expirationMs;

    public JwtService(
            @Value("${fincz.jwt.secret}") String secret,
            @Value("${fincz.jwt.expiration-ms:86400000}") long expirationMs) {
        if (secret == null || secret.isBlank()) {
            throw new IllegalStateException("FINCZ_JWT_SECRET must be configured");
        }
        byte[] keyBytes = secret.getBytes(StandardCharsets.UTF_8);
        if (keyBytes.length < 32) {
            throw new IllegalStateException("JWT secret must be at least 32 bytes (256 bits)");
        }
        this.key = Keys.hmacShaKeyFor(keyBytes);
        this.expirationMs = expirationMs;
    }

    public String generateToken(String email, String role) {
        return Jwts.builder()
                .id(UUID.randomUUID().toString())
                .subject(email)
                .claims(Map.of("role", role != null ? role : "ROLE_USER"))
                .issuedAt(new Date())
                .expiration(new Date(System.currentTimeMillis() + expirationMs))
                .signWith(key)
                .compact();
    }

    public String generateTempMfaToken(String email) {
        return Jwts.builder()
                .subject(email)
                .claims(Map.of("mfa_pending", true))
                .issuedAt(new Date())
                .expiration(new Date(System.currentTimeMillis() + 5 * 60 * 1000L))
                .signWith(key)
                .compact();
    }

    public Claims parseClaims(String token) {
        return Jwts.parser()
                .verifyWith(key)
                .build()
                .parseSignedClaims(token)
                .getPayload();
    }

    public String extractEmail(String token) {
        return parseClaims(token).getSubject();
    }

    public String extractJti(String token) {
        return parseClaims(token).getId();
    }

    public String extractRole(String token) {
        Object role = parseClaims(token).get("role");
        String value = role != null ? role.toString().trim() : "ROLE_USER";
        if (value.isEmpty()) {
            return "ROLE_USER";
        }
        return value.startsWith("ROLE_") ? value : "ROLE_" + value;
    }

    public boolean isTokenValid(String token) {
        try {
            Claims claims = parseClaims(token);
            return claims.getExpiration().after(new Date()) && !Boolean.TRUE.equals(claims.get("mfa_pending"));
        } catch (Exception e) {
            return false;
        }
    }

    public boolean isTempMfaTokenValid(String token) {
        try {
            Claims claims = parseClaims(token);
            return claims.getExpiration().after(new Date()) && Boolean.TRUE.equals(claims.get("mfa_pending"));
        } catch (Exception e) {
            return false;
        }
    }
}
