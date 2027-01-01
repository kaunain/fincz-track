package com.fincz.track.user.service;

import com.fincz.track.common.exception.ApiException;
import com.fincz.track.user.dto.UserDtos.*;
import com.fincz.track.user.entity.User;
import com.fincz.track.user.repository.UserRepository;
import com.fincz.track.user.security.JwtService;
import com.fincz.track.user.security.TokenRevocationService;
import dev.samstevens.totp.code.CodeGenerator;
import dev.samstevens.totp.code.CodeVerifier;
import dev.samstevens.totp.code.DefaultCodeGenerator;
import dev.samstevens.totp.code.DefaultCodeVerifier;
import dev.samstevens.totp.secret.DefaultSecretGenerator;
import dev.samstevens.totp.secret.SecretGenerator;
import dev.samstevens.totp.time.SystemTimeProvider;
import java.security.SecureRandom;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class AuthService {

    public static final String DEMO_EMAIL = "demo@fincz.com";
    private static final int MAX_FAILED_ATTEMPTS = 5;
    private static final int LOCKOUT_MINUTES = 15;
    private static final SecureRandom SECURE_RANDOM = new SecureRandom();

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;
    private final TokenRevocationService tokenRevocationService;
    private final SecurityAuditService auditService;
    private final SecretGenerator secretGenerator = new DefaultSecretGenerator();
    private final CodeVerifier codeVerifier;

    public AuthService(
            UserRepository userRepository,
            PasswordEncoder passwordEncoder,
            JwtService jwtService,
            TokenRevocationService tokenRevocationService,
            SecurityAuditService auditService) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.jwtService = jwtService;
        this.tokenRevocationService = tokenRevocationService;
        this.auditService = auditService;
        CodeGenerator generator = new DefaultCodeGenerator();
        this.codeVerifier = new DefaultCodeVerifier(generator, new SystemTimeProvider());
    }

    @Transactional
    public void signup(SignupRequest req) {
        String normalizedEmail = req.email().trim().toLowerCase();
        if (userRepository.existsByEmail(normalizedEmail)) {
            throw new ApiException(HttpStatus.CONFLICT, "Email already registered");
        }
        User user = new User();
        user.setEmail(normalizedEmail);
        user.setRole("ROLE_USER");
        user.setPassword(passwordEncoder.encode(req.password()));
        if (req.name() != null && !req.name().isBlank()) {
            String[] parts = req.name().trim().split("\\s+", 2);
            user.setFirstName(parts[0]);
            if (parts.length > 1) {
                user.setLastName(parts[1]);
            }
        }
        userRepository.save(user);
        auditService.record(normalizedEmail, "SIGNUP", "New user account registered");
    }

    @Transactional
    public AuthResponse login(LoginRequest req) {
        String normalizedEmail = req.email().trim().toLowerCase();
        User user = userRepository.findByEmail(normalizedEmail)
                .orElseThrow(() -> new ApiException(HttpStatus.UNAUTHORIZED, "Invalid email or password"));

        if (user.getLockedUntil() != null && user.getLockedUntil().isAfter(LocalDateTime.now())) {
            auditService.record(normalizedEmail, "LOGIN_LOCKED", "Blocked login attempt on locked account");
            throw new ApiException(HttpStatus.LOCKED, "Account temporarily locked due to failed attempts. Try again later.");
        }

        if (!passwordEncoder.matches(req.password(), user.getPassword())) {
            int attempts = user.getFailedLoginAttempts() + 1;
            user.setFailedLoginAttempts(attempts);
            if (attempts >= MAX_FAILED_ATTEMPTS) {
                user.setLockedUntil(LocalDateTime.now().plusMinutes(LOCKOUT_MINUTES));
                auditService.record(normalizedEmail, "ACCOUNT_LOCKED", "Account locked for 15 minutes after 5 failed attempts");
            } else {
                auditService.record(normalizedEmail, "LOGIN_FAILED", "Failed password attempt " + attempts + " of " + MAX_FAILED_ATTEMPTS);
            }
            userRepository.save(user);
            throw new ApiException(HttpStatus.UNAUTHORIZED, "Invalid email or password");
        }

        if (user.getFailedLoginAttempts() > 0 || user.getLockedUntil() != null) {
            user.setFailedLoginAttempts(0);
            user.setLockedUntil(null);
            userRepository.save(user);
        }

        if (user.isMfaEnabled()) {
            String tempToken = jwtService.generateTempMfaToken(user.getEmail());
            return new AuthResponse(null, user.getEmail(), displayName(user), true, tempToken);
        }

        String token = jwtService.generateToken(user.getEmail(), user.getRole());
        auditService.record(normalizedEmail, "LOGIN_SUCCESS", "Authenticated via password");
        return new AuthResponse(token, user.getEmail(), displayName(user), false, null);
    }

    public AuthResponse demoLogin() {
        User demo = userRepository.findByEmail(DEMO_EMAIL)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Demo account not initialized"));
        String token = jwtService.generateToken(demo.getEmail(), demo.getRole());
        auditService.record(DEMO_EMAIL, "DEMO_LOGIN", "1-click sandbox session started");
        return new AuthResponse(token, demo.getEmail(), displayName(demo), false, null);
    }

    public void logout(String email, String authHeader) {
        if (authHeader != null && authHeader.startsWith("Bearer ")) {
            String token = authHeader.substring(7);
            if (jwtService.isTokenValid(token)) {
                tokenRevocationService.revoke(jwtService.extractJti(token));
            }
        }
        auditService.record(email, "LOGOUT", "Session ended and JWT revoked");
    }

    @Transactional
    public void changePassword(String email, ChangePasswordRequest req) {
        User user = findUser(email);
        assertNotDemoAccount(user);
        if (!passwordEncoder.matches(req.currentPassword(), user.getPassword())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Current password is incorrect");
        }
        user.setPassword(passwordEncoder.encode(req.newPassword()));
        user.setUpdatedAt(LocalDateTime.now());
        userRepository.save(user);
        auditService.record(email, "PASSWORD_CHANGED", "Account password updated");
    }

    @Transactional
    public MfaSetupResponse setupMfa(String email) {
        User user = findUser(email);
        assertNotDemoAccount(user);
        String secret = secretGenerator.generate();
        List<String> rawCodes = generateRecoveryCodes();
        user.setMfaSecret(secret);
        user.setRecoveryCodes(hashRecoveryCodes(rawCodes));
        userRepository.save(user);
        String uri = String.format("otpauth://totp/Fincz-Track:%s?secret=%s&issuer=Fincz-Track", email, secret);
        return new MfaSetupResponse(secret, uri, rawCodes);
    }

    @Transactional
    public void enableMfa(String email, String code) {
        User user = findUser(email);
        assertNotDemoAccount(user);
        if (user.getMfaSecret() == null || !codeVerifier.isValidCode(user.getMfaSecret(), code)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Invalid verification code");
        }
        user.setMfaEnabled(true);
        userRepository.save(user);
        auditService.record(email, "MFA_ENABLED", "TOTP 2FA enabled");
    }

    @Transactional
    public void disableMfa(String email, DisableMfaRequest req) {
        User user = findUser(email);
        assertNotDemoAccount(user);
        boolean validPassword = req != null
                && req.password() != null
                && !req.password().isBlank()
                && passwordEncoder.matches(req.password(), user.getPassword());
        boolean validTotp = req != null
                && req.code() != null
                && !req.code().isBlank()
                && user.getMfaSecret() != null
                && codeVerifier.isValidCode(user.getMfaSecret(), req.code().trim());
        if (!validPassword && !validTotp) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Current password or valid 2FA code is required to disable MFA");
        }
        user.setMfaEnabled(false);
        user.setMfaSecret(null);
        user.getRecoveryCodes().clear();
        userRepository.save(user);
        auditService.record(email, "MFA_DISABLED", "TOTP 2FA disabled");
    }

    @Transactional
    public MfaVerifyResponse verifyMfa(MfaVerifyRequest req) {
        if (!jwtService.isTempMfaTokenValid(req.tempToken())) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "Expired or invalid MFA session");
        }
        String email = jwtService.extractEmail(req.tempToken());
        User user = findUser(email);

        if (user.getLockedUntil() != null && user.getLockedUntil().isAfter(LocalDateTime.now())) {
            auditService.record(email, "MFA_LOCKED", "Blocked MFA attempt on locked account");
            throw new ApiException(HttpStatus.LOCKED, "Account temporarily locked due to failed attempts. Try again later.");
        }

        String submittedCode = req.code() != null ? req.code().trim() : "";
        boolean validTotp = user.getMfaSecret() != null && codeVerifier.isValidCode(user.getMfaSecret(), submittedCode);
        boolean validRecovery = !validTotp && consumeRecoveryCode(user, submittedCode);
        if (!validTotp && !validRecovery) {
            int attempts = user.getFailedLoginAttempts() + 1;
            user.setFailedLoginAttempts(attempts);
            if (attempts >= MAX_FAILED_ATTEMPTS) {
                user.setLockedUntil(LocalDateTime.now().plusMinutes(LOCKOUT_MINUTES));
                auditService.record(email, "ACCOUNT_LOCKED", "Account locked for 15 minutes after 5 failed MFA attempts");
            } else {
                auditService.record(email, "MFA_FAILED", "Failed MFA attempt " + attempts + " of " + MAX_FAILED_ATTEMPTS);
            }
            userRepository.save(user);
            throw new ApiException(HttpStatus.UNAUTHORIZED, "Invalid 2FA or recovery code");
        }
        if (validRecovery || user.getFailedLoginAttempts() > 0 || user.getLockedUntil() != null) {
            user.setFailedLoginAttempts(0);
            user.setLockedUntil(null);
            userRepository.save(user);
        }
        String token = jwtService.generateToken(user.getEmail(), user.getRole());
        auditService.record(email, "LOGIN_SUCCESS", "Authenticated via TOTP 2FA");
        return new MfaVerifyResponse(token, user.getEmail(), UUID.randomUUID().toString());
    }

    public boolean isMfaEnabled(String email) {
        return findUser(email).isMfaEnabled();
    }

    @Transactional
    public List<String> regenerateRecoveryCodes(String email) {
        User user = findUser(email);
        assertNotDemoAccount(user);
        List<String> rawCodes = generateRecoveryCodes();
        user.setRecoveryCodes(hashRecoveryCodes(rawCodes));
        userRepository.save(user);
        return rawCodes;
    }

    private List<String> hashRecoveryCodes(List<String> rawCodes) {
        return new ArrayList<>(rawCodes.stream().map(passwordEncoder::encode).toList());
    }

    private boolean consumeRecoveryCode(User user, String submittedCode) {
        if (submittedCode.isEmpty() || user.getRecoveryCodes() == null) {
            return false;
        }
        var iterator = user.getRecoveryCodes().iterator();
        while (iterator.hasNext()) {
            String stored = iterator.next();
            boolean matched = stored.startsWith("$2")
                    ? passwordEncoder.matches(submittedCode, stored)
                    : stored.equals(submittedCode);
            if (matched) {
                iterator.remove();
                return true;
            }
        }
        return false;
    }

    private void assertNotDemoAccount(User user) {
        if ("ROLE_DEMO".equalsIgnoreCase(user.getRole()) || DEMO_EMAIL.equalsIgnoreCase(user.getEmail())) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Demo sandbox accounts cannot modify security credentials or 2FA");
        }
    }

    private User findUser(String email) {
        return userRepository.findByEmail(email)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "User not found"));
    }

    private String displayName(User user) {
        String first = user.getFirstName() != null ? user.getFirstName() : "";
        String last = user.getLastName() != null ? user.getLastName() : "";
        String full = (first + " " + last).trim();
        return full.isEmpty() ? user.getEmail() : full;
    }

    private List<String> generateRecoveryCodes() {
        List<String> codes = new ArrayList<>();
        for (int i = 0; i < 6; i++) {
            codes.add(String.format("%04d-%04d", SECURE_RANDOM.nextInt(10000), SECURE_RANDOM.nextInt(10000)));
        }
        return codes;
    }
}
