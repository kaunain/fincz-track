package com.fincz.track.user.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.util.List;

public final class UserDtos {
    private UserDtos() {}

    public static final String CHAR_POLICY_REGEX = "^(?=.*[a-z])(?=.*[A-Z])(?=.*\\d)(?=.*[^A-Za-z0-9]).+$";
    public static final String CHAR_POLICY_MSG = "Password must be 8+ chars with uppercase, lowercase, number, and special character";

    public record SignupRequest(
            @Size(max = 100) String name,
            @NotBlank @Email @Size(max = 150) String email,
            @NotBlank
            @Size(min = 8, max = 128, message = "Password must be between 8 and 128 characters")
            @Pattern(regexp = CHAR_POLICY_REGEX, message = CHAR_POLICY_MSG)
            String password
    ) {}

    public record LoginRequest(
            @NotBlank @Email String email,
            @NotBlank String password
    ) {}

    public record AuthResponse(
            String token,
            String email,
            String name,
            boolean mfaRequired,
            String tempToken
    ) {}

    public record MfaSetupResponse(
            String secret,
            String qrCodeUri,
            List<String> recoveryCodes
    ) {}

    public record MfaRequest(@NotBlank String code) {}

    public record MfaVerifyRequest(
            @NotBlank String tempToken,
            @NotBlank String code
    ) {}

    public record MfaVerifyResponse(
            String token,
            String email,
            String deviceToken
    ) {}

    public record ChangePasswordRequest(
            @NotBlank String currentPassword,
            @NotBlank
            @Size(min = 8, max = 128, message = "New password must be between 8 and 128 characters")
            @Pattern(regexp = CHAR_POLICY_REGEX, message = CHAR_POLICY_MSG)
            String newPassword
    ) {}

    public record UserResponse(
            Long id,
            String email,
            String role,
            String firstName,
            String lastName,
            String phone,
            Integer age,
            String occupation,
            String financialGoals,
            String address,
            String city,
            String currency,
            boolean mfaEnabled,
            String avatarUrl
    ) {}

    public record UserUpdateRequest(
            String firstName,
            String lastName,
            String phone,
            Integer age,
            String occupation,
            String financialGoals,
            String address,
            String city,
            String currency
    ) {}
}
