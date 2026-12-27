package com.fincz.track.user.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

import java.util.List;

public final class UserDtos {
    private UserDtos() {}

    public record SignupRequest(
            String name,
            @NotBlank @Email String email,
            @NotBlank @Size(min = 6, message = "Password must be at least 6 characters") String password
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
            @NotBlank @Size(min = 6) String newPassword
    ) {}

    public record UserResponse(
            Long id,
            String email,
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
