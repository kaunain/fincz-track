package com.fincz.track.user.service;

import com.fincz.track.common.exception.ApiException;
import com.fincz.track.user.dto.UserDtos.*;
import com.fincz.track.user.entity.User;
import com.fincz.track.user.repository.UserRepository;
import com.fincz.track.user.security.JwtService;
import dev.samstevens.totp.code.CodeGenerator;
import dev.samstevens.totp.code.CodeVerifier;
import dev.samstevens.totp.code.DefaultCodeGenerator;
import dev.samstevens.totp.code.DefaultCodeVerifier;
import dev.samstevens.totp.secret.DefaultSecretGenerator;
import dev.samstevens.totp.secret.SecretGenerator;
import dev.samstevens.totp.time.SystemTimeProvider;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.security.SecureRandom;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

@Service
public class AuthService {

    public static final String DEMO_EMAIL = "demo@fincz.com";

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;
    private final SecretGenerator secretGenerator = new DefaultSecretGenerator();
    private final CodeVerifier codeVerifier;

    public AuthService(UserRepository userRepository, PasswordEncoder passwordEncoder, JwtService jwtService) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.jwtService = jwtService;
        CodeGenerator generator = new DefaultCodeGenerator();
        this.codeVerifier = new DefaultCodeVerifier(generator, new SystemTimeProvider());
    }

    @Transactional
    public void signup(SignupRequest req) {
        if (userRepository.existsByEmail(req.email().toLowerCase())) {
            throw new ApiException(HttpStatus.CONFLICT, "Email already registered");
        }
        User user = new User();
        user.setEmail(req.email().toLowerCase());
        user.setPassword(passwordEncoder.encode(req.password()));
        if (req.name() != null && !req.name().isBlank()) {
            String[] parts = req.name().trim().split("\\s+", 2);
            user.setFirstName(parts[0]);
            if (parts.length > 1) {
                user.setLastName(parts[1]);
            }
        }
        userRepository.save(user);
    }

    public AuthResponse login(LoginRequest req) {
        User user = userRepository.findByEmail(req.email().toLowerCase())
                .orElseThrow(() -> new ApiException(HttpStatus.UNAUTHORIZED, "Invalid email or password"));

        if (!passwordEncoder.matches(req.password(), user.getPassword())) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "Invalid email or password");
        }

        if (user.isMfaEnabled()) {
            String tempToken = jwtService.generateTempMfaToken(user.getEmail());
            return new AuthResponse(null, user.getEmail(), displayName(user), true, tempToken);
        }

        String token = jwtService.generateToken(user.getEmail(), user.getRole());
        return new AuthResponse(token, user.getEmail(), displayName(user), false, null);
    }

    public AuthResponse demoLogin() {
        User demo = userRepository.findByEmail(DEMO_EMAIL)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Demo account not initialized"));
        String token = jwtService.generateToken(demo.getEmail(), demo.getRole());
        return new AuthResponse(token, demo.getEmail(), displayName(demo), false, null);
    }

    @Transactional
    public void changePassword(String email, ChangePasswordRequest req) {
        User user = findUser(email);
        if (!passwordEncoder.matches(req.currentPassword(), user.getPassword())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Current password is incorrect");
        }
        user.setPassword(passwordEncoder.encode(req.newPassword()));
        user.setUpdatedAt(LocalDateTime.now());
        userRepository.save(user);
    }

    @Transactional
    public MfaSetupResponse setupMfa(String email) {
        User user = findUser(email);
        String secret = secretGenerator.generate();
        List<String> codes = generateRecoveryCodes();
        user.setMfaSecret(secret);
        user.setRecoveryCodes(codes);
        userRepository.save(user);
        String uri = String.format("otpauth://totp/Fincz-Track:%s?secret=%s&issuer=Fincz-Track", email, secret);
        return new MfaSetupResponse(secret, uri, codes);
    }

    @Transactional
    public void enableMfa(String email, String code) {
        User user = findUser(email);
        if (user.getMfaSecret() == null || !codeVerifier.isValidCode(user.getMfaSecret(), code)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Invalid verification code");
        }
        user.setMfaEnabled(true);
        userRepository.save(user);
    }

    @Transactional
    public void disableMfa(String email) {
        User user = findUser(email);
        user.setMfaEnabled(false);
        user.setMfaSecret(null);
        user.getRecoveryCodes().clear();
        userRepository.save(user);
    }

    @Transactional
    public MfaVerifyResponse verifyMfa(MfaVerifyRequest req) {
        if (!jwtService.isTempMfaTokenValid(req.tempToken())) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "Expired or invalid MFA session");
        }
        String email = jwtService.extractEmail(req.tempToken());
        User user = findUser(email);

        boolean validTotp = user.getMfaSecret() != null && codeVerifier.isValidCode(user.getMfaSecret(), req.code());
        boolean validRecovery = user.getRecoveryCodes().remove(req.code());
        if (!validTotp && !validRecovery) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "Invalid 2FA or recovery code");
        }
        if (validRecovery) {
            userRepository.save(user);
        }
        String token = jwtService.generateToken(user.getEmail(), user.getRole());
        return new MfaVerifyResponse(token, user.getEmail(), UUID.randomUUID().toString());
    }

    public boolean isMfaEnabled(String email) {
        return findUser(email).isMfaEnabled();
    }

    @Transactional
    public List<String> regenerateRecoveryCodes(String email) {
        User user = findUser(email);
        List<String> codes = generateRecoveryCodes();
        user.setRecoveryCodes(codes);
        userRepository.save(user);
        return codes;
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
        SecureRandom random = new SecureRandom();
        List<String> codes = new ArrayList<>();
        for (int i = 0; i < 6; i++) {
            codes.add(String.format("%04d-%04d", random.nextInt(10000), random.nextInt(10000)));
        }
        return codes;
    }
}
