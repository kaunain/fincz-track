package com.fincz.track.common.security;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.fincz.track.common.exception.ApiException;
import com.fincz.track.user.dto.UserDtos.ChangePasswordRequest;
import com.fincz.track.user.dto.UserDtos.DisableMfaRequest;
import com.fincz.track.user.dto.UserDtos.LoginRequest;
import com.fincz.track.user.dto.UserDtos.MfaVerifyRequest;
import com.fincz.track.user.dto.UserDtos.UserUpdateRequest;
import com.fincz.track.user.entity.User;
import com.fincz.track.user.repository.UserRepository;
import com.fincz.track.user.security.JwtService;
import com.fincz.track.user.security.TokenRevocationService;
import com.fincz.track.user.service.AuthService;
import com.fincz.track.user.service.SecurityAuditService;
import com.fincz.track.user.service.UserService;
import jakarta.servlet.FilterChain;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;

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

    @Test
    void rateLimitFilterIgnoresSpoofedXForwardedForHeader() throws Exception {
        RateLimitFilter filter = new RateLimitFilter(true, 1, 3, 12);
        FilterChain chain = mock(FilterChain.class);

        MockHttpServletRequest first = new MockHttpServletRequest("POST", "/api/auth/login");
        first.setContextPath("/api");
        first.setRemoteAddr("198.51.100.5");
        first.addHeader("X-Forwarded-For", "1.1.1.1");
        MockHttpServletResponse firstRes = new MockHttpServletResponse();
        filter.doFilter(first, firstRes, chain);
        assertThat(firstRes.getStatus()).isEqualTo(200);

        MockHttpServletRequest second = new MockHttpServletRequest("POST", "/api/auth/login");
        second.setContextPath("/api");
        second.setRemoteAddr("198.51.100.5");
        second.addHeader("X-Forwarded-For", "2.2.2.2");
        MockHttpServletResponse secondRes = new MockHttpServletResponse();
        filter.doFilter(second, secondRes, chain);
        assertThat(secondRes.getStatus()).isEqualTo(429);
    }

    @Test
    void jwtServiceRejectsShortSecrets() {
        assertThatThrownBy(() -> new JwtService("", 3600000))
                .isInstanceOf(IllegalStateException.class);
        assertThatThrownBy(() -> new JwtService("short-secret", 3600000))
                .isInstanceOf(IllegalStateException.class);
    }

    @Test
    void disableMfaRequiresReAuthenticationAndVerifyMfaLocksAfterFailures() {
        UserRepository userRepo = mock(UserRepository.class);
        PasswordEncoder encoder = new BCryptPasswordEncoder();
        JwtService jwtService = new JwtService("test-secret-key-at-least-32-bytes-long-2026!", 3600000);
        AuthService authService = new AuthService(
                userRepo, encoder, jwtService, new TokenRevocationService(3600000), mock(SecurityAuditService.class));

        User user = new User();
        user.setEmail("bob@example.com");
        user.setRole("ROLE_USER");
        user.setMfaEnabled(true);
        user.setPassword(encoder.encode("Secret@123"));
        user.setRecoveryCodes(new ArrayList<>(List.of(encoder.encode("1234-5678"))));
        when(userRepo.findByEmail("bob@example.com")).thenReturn(Optional.of(user));

        assertThatThrownBy(() -> authService.disableMfa("bob@example.com", new DisableMfaRequest("wrong", null)))
                .isInstanceOf(ApiException.class)
                .extracting("status")
                .isEqualTo(HttpStatus.BAD_REQUEST);

        authService.disableMfa("bob@example.com", new DisableMfaRequest("Secret@123", null));
        assertThat(user.isMfaEnabled()).isFalse();

        String tempToken = jwtService.generateTempMfaToken("bob@example.com");
        for (int i = 0; i < 5; i++) {
            assertThatThrownBy(() -> authService.verifyMfa(new MfaVerifyRequest(tempToken, "000000")))
                    .isInstanceOf(ApiException.class)
                    .extracting("status")
                    .isEqualTo(HttpStatus.UNAUTHORIZED);
        }

        assertThatThrownBy(() -> authService.verifyMfa(new MfaVerifyRequest(tempToken, "1234-5678")))
                .isInstanceOf(ApiException.class)
                .extracting("status")
                .isEqualTo(HttpStatus.LOCKED);

        user.setLockedUntil(null);
        user.setFailedLoginAttempts(0);
        var setup = authService.setupMfa("bob@example.com");
        assertThat(setup.recoveryCodes()).hasSize(6);
        List<String> regenerated = authService.regenerateRecoveryCodes("bob@example.com");
        assertThat(regenerated).hasSize(6);

        var verified = authService.verifyMfa(new MfaVerifyRequest(tempToken, regenerated.get(0)));
        assertThat(verified.token()).isNotBlank();
    }

    @Test
    void userServiceBlocksDemoMutationAndInvalidAvatarMagicBytes() {
        UserRepository userRepo = mock(UserRepository.class);
        UserService userService = new UserService(userRepo);

        User demo = new User();
        demo.setEmail(AuthService.DEMO_EMAIL);
        demo.setRole("ROLE_DEMO");
        when(userRepo.findByEmail(AuthService.DEMO_EMAIL)).thenReturn(Optional.of(demo));

        assertThatThrownBy(() -> userService.updateProfile(
                AuthService.DEMO_EMAIL, new UserUpdateRequest("Hack", null, null, null, null, null, null, null, null)))
                .isInstanceOf(ApiException.class)
                .extracting("status")
                .isEqualTo(HttpStatus.FORBIDDEN);

        User alice = new User();
        alice.setEmail("alice@example.com");
        alice.setRole("ROLE_USER");
        when(userRepo.findByEmail("alice@example.com")).thenReturn(Optional.of(alice));

        MockMultipartFile fakePng = new MockMultipartFile(
                "file", "avatar.png", "image/png", "not-actually-a-png-payload".getBytes());
        assertThatThrownBy(() -> userService.uploadAvatar("alice@example.com", fakePng))
                .isInstanceOf(ApiException.class)
                .extracting("status")
                .isEqualTo(HttpStatus.BAD_REQUEST);

        when(userRepo.save(alice)).thenReturn(alice);
        byte[] validPngHeader = new byte[] {
            (byte) 0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A, 0x00, 0x00, 0x00, 0x0D
        };
        MockMultipartFile validPng = new MockMultipartFile("file", "avatar.png", "image/png", validPngHeader);
        var uploaded = userService.uploadAvatar("alice@example.com", validPng);
        assertThat(uploaded.avatarUrl()).startsWith("data:image/png;base64,");
    }
}
