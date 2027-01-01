package com.fincz.track.user.controller;

import com.fincz.track.user.dto.UserDtos.*;
import com.fincz.track.user.service.AuthService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import java.util.List;
import java.util.Map;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/auth")
@Tag(name = "Authentication", description = "Signup, login, 1-click live demo, and TOTP 2FA")
public class AuthController {

    private final AuthService authService;

    public AuthController(AuthService authService) {
        this.authService = authService;
    }

    @PostMapping("/signup")
    @Operation(summary = "Register a new user account")
    public ResponseEntity<Map<String, String>> signup(@Valid @RequestBody SignupRequest req) {
        authService.signup(req);
        return ResponseEntity.ok(Map.of("message", "User registered successfully"));
    }

    @PostMapping("/login")
    @Operation(summary = "Authenticate with email and password")
    public ResponseEntity<AuthResponse> login(@Valid @RequestBody LoginRequest req) {
        return ResponseEntity.ok(authService.login(req));
    }

    @PostMapping("/demo")
    @Operation(summary = "1-click demo login with pre-seeded portfolio")
    public ResponseEntity<AuthResponse> demoLogin() {
        return ResponseEntity.ok(authService.demoLogin());
    }

    @PostMapping("/logout")
    @Operation(summary = "Revoke the active JWT session token")
    public ResponseEntity<Map<String, String>> logout(
            @AuthenticationPrincipal String email,
            @RequestHeader(value = "Authorization", required = false) String authHeader) {
        authService.logout(email, authHeader);
        return ResponseEntity.ok(Map.of("message", "Logged out and token revoked"));
    }

    @PutMapping("/change-password")
    @PreAuthorize("!hasRole('DEMO')")
    public ResponseEntity<Map<String, String>> changePassword(
            @AuthenticationPrincipal String email,
            @Valid @RequestBody ChangePasswordRequest req) {
        authService.changePassword(email, req);
        return ResponseEntity.ok(Map.of("message", "Password updated"));
    }

    @GetMapping("/mfa/setup")
    @PreAuthorize("!hasRole('DEMO')")
    public ResponseEntity<MfaSetupResponse> setupMfa(@AuthenticationPrincipal String email) {
        return ResponseEntity.ok(authService.setupMfa(email));
    }

    @PostMapping("/mfa/enable")
    @PreAuthorize("!hasRole('DEMO')")
    public ResponseEntity<Map<String, String>> enableMfa(
            @AuthenticationPrincipal String email,
            @Valid @RequestBody MfaRequest req) {
        authService.enableMfa(email, req.code());
        return ResponseEntity.ok(Map.of("message", "MFA enabled"));
    }

    @PostMapping("/mfa/disable")
    @PreAuthorize("!hasRole('DEMO')")
    public ResponseEntity<Map<String, String>> disableMfa(
            @AuthenticationPrincipal String email,
            @RequestBody(required = false) DisableMfaRequest req) {
        authService.disableMfa(email, req);
        return ResponseEntity.ok(Map.of("message", "MFA disabled"));
    }

    @PostMapping("/mfa/verify")
    public ResponseEntity<MfaVerifyResponse> verifyMfa(@Valid @RequestBody MfaVerifyRequest req) {
        return ResponseEntity.ok(authService.verifyMfa(req));
    }

    @GetMapping("/mfa/status")
    public ResponseEntity<Map<String, Boolean>> getMfaStatus(@AuthenticationPrincipal String email) {
        return ResponseEntity.ok(Map.of("enabled", authService.isMfaEnabled(email)));
    }

    @PostMapping("/mfa/recovery-codes/regenerate")
    @PreAuthorize("!hasRole('DEMO')")
    public ResponseEntity<List<String>> regenerateRecoveryCodes(@AuthenticationPrincipal String email) {
        return ResponseEntity.ok(authService.regenerateRecoveryCodes(email));
    }
}
