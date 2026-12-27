package com.fincz.track.common.security;

import com.fincz.track.common.exception.ApiException;
import com.fincz.track.user.dto.UserDtos.ChangePasswordRequest;
import com.fincz.track.user.dto.UserDtos.LoginRequest;
import com.fincz.track.user.entity.User;
import com.fincz.track.user.repository.UserRepository;
import com.fincz.track.user.security.JwtService;
import com.fincz.track.user.security.TokenRevocationService;
import com.fincz.track.user.service.AuthService;
import com.fincz.track.user.service.SecurityAuditService;
import jakarta.servlet.FilterChain;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

class SecurityAndRateLimitTest {

    @Test
    void rateLimitFilterBlocksExcessAuthRequestsWith429AndHeaders() throws Exception {
        RateLimitFilter filter = new RateLimitFilter(true, 3, 3, 12);
        FilterChain chain = mock(FilterChain.class);

        for (int i = 0; i < 3; i++) {
            MockHttpServletRequest req = new MockHttpServletRequest("POST", "/api/auth/login");
            req.setContextPath("/api");
            req.setRemoteAddr("203.0.113.10");
            MockHttpServletResponse res = new MockHttpServletResponse();
            filter.doFilter(req, res, chain);
            assertThat(res.getStatus()).isEqualTo(200);
            assertThat(res.getHeader("X-RateLimit-Limit")).isEqualTo("3");
        }

        MockHttpServletRequest blockedReq = new MockHttpServletRequest("POST", "/api/auth/login");
        blockedReq.setContextPath("/api");
        blockedReq.setRemoteAddr("203.0.113.10");
        MockHttpServletResponse blockedRes = new MockHttpServletResponse();
        filter.doFilter(blockedReq, blockedRes, chain);

        assertThat(blockedRes.getStatus()).isEqualTo(429);
        assertThat(blockedRes.getHeader("X-RateLimit-Remaining")).isEqualTo("0");
        assertThat(blockedRes.getHeader("Retry-After")).isNotBlank();
    }

    @Test
    void jwtServiceExtractsRoleAndJtiAndSupportsLogoutRevocation() {
        JwtService jwtService = new JwtService("test-secret-key-at-least-32-bytes-long-2026!", 3600000);
        TokenRevocationService revocationService = new TokenRevocationService(3600000);
        SecurityAuditService auditService = mock(SecurityAuditService.class);
        AuthService authService = new AuthService(
                mock(UserRepository.class), new BCryptPasswordEncoder(), jwtService, revocationService, auditService);

        String adminToken = jwtService.generateToken("admin@fincz.com", "ROLE_ADMIN");
        String jti = jwtService.extractJti(adminToken);

        assertThat(jwtService.isTokenValid(adminToken)).isTrue();
        assertThat(jwtService.extractRole(adminToken)).isEqualTo("ROLE_ADMIN");
        assertThat(revocationService.isRevoked(jti)).isFalse();

        authService.logout("admin@fincz.com", "Bearer " + adminToken);

        assertThat(revocationService.isRevoked(jti)).isTrue();
        verify(auditService).record("admin@fincz.com", "LOGOUT", "Session ended and JWT revoked");
    }

    @Test
    void authServiceLocksAccountAfterFiveFailedAttempts() {
        UserRepository userRepo = mock(UserRepository.class);
        PasswordEncoder encoder = new BCryptPasswordEncoder();
        JwtService jwtService = new JwtService("test-secret-key-at-least-32-bytes-long-2026!", 3600000);
        SecurityAuditService auditService = mock(SecurityAuditService.class);
        AuthService authService = new AuthService(
                userRepo, encoder, jwtService, new TokenRevocationService(3600000), auditService);

        User user = new User();
        user.setEmail("alice@example.com");
        user.setPassword(encoder.encode("Correct@123"));
        user.setRole("ROLE_USER");
        when(userRepo.findByEmail("alice@example.com")).thenReturn(Optional.of(user));

        for (int i = 0; i < 5; i++) {
            assertThatThrownBy(() -> authService.login(new LoginRequest("alice@example.com", "WrongPass!")))
                    .isInstanceOf(ApiException.class)
                    .extracting("status")
                    .isEqualTo(HttpStatus.UNAUTHORIZED);
        }

        assertThatThrownBy(() -> authService.login(new LoginRequest("alice@example.com", "Correct@123")))
                .isInstanceOf(ApiException.class)
                .extracting("status")
                .isEqualTo(HttpStatus.LOCKED);

        verify(auditService).record("alice@example.com", "ACCOUNT_LOCKED", "Account locked for 15 minutes after 5 failed attempts");
    }

    @Test
    void demoAccountCannotChangePasswordOrSetupMfa() {
        UserRepository userRepo = mock(UserRepository.class);
        PasswordEncoder encoder = new BCryptPasswordEncoder();
        JwtService jwtService = new JwtService("test-secret-key-at-least-32-bytes-long-2026!", 3600000);
        AuthService authService = new AuthService(
                userRepo, encoder, jwtService, new TokenRevocationService(3600000), mock(SecurityAuditService.class));

        User demo = new User();
        demo.setEmail(AuthService.DEMO_EMAIL);
        demo.setRole("ROLE_DEMO");
        demo.setPassword(encoder.encode("Demo@1234"));
        when(userRepo.findByEmail(AuthService.DEMO_EMAIL)).thenReturn(Optional.of(demo));

        assertThatThrownBy(() -> authService.changePassword(
                AuthService.DEMO_EMAIL, new ChangePasswordRequest("Demo@1234", "NewStrong@123")))
                .isInstanceOf(ApiException.class)
                .extracting("status")
                .isEqualTo(HttpStatus.FORBIDDEN);

        assertThatThrownBy(() -> authService.setupMfa(AuthService.DEMO_EMAIL))
                .isInstanceOf(ApiException.class)
                .extracting("status")
                .isEqualTo(HttpStatus.FORBIDDEN);
    }
}
