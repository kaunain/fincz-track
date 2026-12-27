package com.fincz.track.common.security;

import com.github.benmanes.caffeine.cache.Cache;
import com.github.benmanes.caffeine.cache.Caffeine;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.time.Duration;
import java.util.concurrent.atomic.AtomicInteger;

/**
 * Tiered in-memory sliding-window rate limiter backed by Caffeine.
 * Protects authentication, AI copilot, and general API endpoints from brute-force and abuse.
 */
@Component
public class RateLimitFilter extends OncePerRequestFilter {

    private final boolean enabled;
    private final int authRequestsPerMinute;
    private final int aiRequestsPerMinute;
    private final int generalRequestsPerMinute;

    private final Cache<String, WindowCounter> counters = Caffeine.newBuilder()
            .expireAfterWrite(Duration.ofMinutes(2))
            .maximumSize(20_000)
            .build();

    public RateLimitFilter(
            @Value("${fincz.rate-limit.enabled:true}") boolean enabled,
            @Value("${fincz.rate-limit.auth-rpm:3}") int authRequestsPerMinute,
            @Value("${fincz.rate-limit.ai-rpm:3}") int aiRequestsPerMinute,
            @Value("${fincz.rate-limit.general-rpm:12}") int generalRequestsPerMinute) {
        this.enabled = enabled;
        this.authRequestsPerMinute = authRequestsPerMinute;
        this.aiRequestsPerMinute = aiRequestsPerMinute;
        this.generalRequestsPerMinute = generalRequestsPerMinute;
    }

    @Override
    protected boolean shouldNotFilter(HttpServletRequest request) {
        if (!enabled || HttpMethod.OPTIONS.matches(request.getMethod())) {
            return true;
        }
        String path = normalizePath(request);
        return path.equals("/actuator/health")
                || path.startsWith("/swagger-ui")
                || path.startsWith("/v3/api-docs");
    }

    @Override
    protected void doFilterInternal(
            HttpServletRequest request,
            HttpServletResponse response,
            FilterChain filterChain) throws ServletException, IOException {

        String path = normalizePath(request);
        Tier tier = resolveTier(path);
        String subject = resolveSubject(request, tier);
        String key = tier.name() + ":" + subject;

        long now = System.currentTimeMillis();
        WindowCounter counter = counters.get(key, k -> new WindowCounter(now));
        int count = counter.incrementAndGet(now);
        int remaining = Math.max(0, tier.limit - count);

        response.setHeader("X-RateLimit-Limit", String.valueOf(tier.limit));
        response.setHeader("X-RateLimit-Remaining", String.valueOf(remaining));
        response.setHeader("X-RateLimit-Policy", tier.name().toLowerCase() + ";w=60");

        if (count > tier.limit) {
            long retryAfterSec = Math.max(1L, (counter.windowEndMs() - now) / 1000L);
            response.setHeader("Retry-After", String.valueOf(retryAfterSec));
            response.setStatus(HttpStatus.TOO_MANY_REQUESTS.value());
            response.setContentType(MediaType.APPLICATION_JSON_VALUE);
            response.getWriter().write(
                    "{\"status\":429,\"error\":\"Too Many Requests\",\"message\":\"Rate limit exceeded for "
                            + tier.name().toLowerCase() + " tier. Please retry in " + retryAfterSec + "s.\"}"
            );
            return;
        }

        filterChain.doFilter(request, response);
    }

    private String normalizePath(HttpServletRequest request) {
        String uri = request.getRequestURI();
        String ctx = request.getContextPath();
        if (ctx != null && !ctx.isEmpty() && uri.startsWith(ctx)) {
            return uri.substring(ctx.length());
        }
        return uri;
    }

    private Tier resolveTier(String path) {
        if (path.startsWith("/auth/login")
                || path.startsWith("/auth/signup")
                || path.startsWith("/auth/demo")
                || path.startsWith("/auth/mfa/verify")) {
            return new Tier("AUTH", authRequestsPerMinute);
        }
        if (path.startsWith("/ai/")) {
            return new Tier("AI", aiRequestsPerMinute);
        }
        return new Tier("GENERAL", generalRequestsPerMinute);
    }

    private String resolveSubject(HttpServletRequest request, Tier tier) {
        String ip = extractClientIp(request);
        if (!"AUTH".equals(tier.name)) {
            Authentication auth = SecurityContextHolder.getContext().getAuthentication();
            if (auth != null && auth.isAuthenticated() && auth.getPrincipal() != null) {
                return auth.getPrincipal().toString() + "@" + ip;
            }
        }
        return ip;
    }

    private String extractClientIp(HttpServletRequest request) {
        String forwarded = request.getHeader("X-Forwarded-For");
        if (forwarded != null && !forwarded.isBlank()) {
            return forwarded.split(",")[0].trim();
        }
        return request.getRemoteAddr() != null ? request.getRemoteAddr() : "unknown";
    }

    private record Tier(String name, int limit) {}

    private static final class WindowCounter {
        private static final long WINDOW_MS = 60_000L;
        private long windowStartMs;
        private final AtomicInteger count = new AtomicInteger(0);

        private WindowCounter(long now) {
            this.windowStartMs = now;
        }

        synchronized int incrementAndGet(long now) {
            if (now - windowStartMs >= WINDOW_MS) {
                windowStartMs = now;
                count.set(0);
            }
            return count.incrementAndGet();
        }

        synchronized long windowEndMs() {
            return windowStartMs + WINDOW_MS;
        }
    }
}
