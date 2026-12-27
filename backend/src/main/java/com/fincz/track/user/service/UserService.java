package com.fincz.track.user.service;

import com.fincz.track.common.exception.ApiException;
import com.fincz.track.user.dto.UserDtos.UserResponse;
import com.fincz.track.user.dto.UserDtos.UserUpdateRequest;
import com.fincz.track.user.entity.User;
import com.fincz.track.user.repository.UserRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.time.LocalDateTime;
import java.util.Base64;

@Service
public class UserService {

    private final UserRepository userRepository;

    public UserService(UserRepository userRepository) {
        this.userRepository = userRepository;
    }

    public UserResponse getProfile(String email) {
        User user = userRepository.findByEmail(email)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "User not found"));
        return toResponse(user);
    }

    @Transactional
    public UserResponse updateProfile(String email, UserUpdateRequest req) {
        User user = userRepository.findByEmail(email)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "User not found"));
        if (req.firstName() != null) user.setFirstName(req.firstName());
        if (req.lastName() != null) user.setLastName(req.lastName());
        if (req.phone() != null) user.setPhone(req.phone());
        if (req.age() != null) user.setAge(req.age());
        if (req.occupation() != null) user.setOccupation(req.occupation());
        if (req.financialGoals() != null) user.setFinancialGoals(req.financialGoals());
        if (req.address() != null) user.setAddress(req.address());
        if (req.city() != null) user.setCity(req.city());
        if (req.currency() != null) user.setCurrency(req.currency());
        user.setUpdatedAt(LocalDateTime.now());
        return toResponse(userRepository.save(user));
    }

    @Transactional
    public UserResponse uploadAvatar(String email, MultipartFile file) {
        User user = userRepository.findByEmail(email)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "User not found"));
        try {
            String mime = file.getContentType() != null ? file.getContentType() : "image/png";
            String base64 = Base64.getEncoder().encodeToString(file.getBytes());
            user.setAvatarUrl("data:" + mime + ";base64," + base64);
            user.setUpdatedAt(LocalDateTime.now());
            return toResponse(userRepository.save(user));
        } catch (IOException e) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Failed to process avatar upload");
        }
    }

    private UserResponse toResponse(User u) {
        return new UserResponse(
                u.getId(), u.getEmail(), u.getFirstName(), u.getLastName(),
                u.getPhone(), u.getAge(), u.getOccupation(), u.getFinancialGoals(),
                u.getAddress(), u.getCity(), u.getCurrency(), u.isMfaEnabled(), u.getAvatarUrl()
        );
    }
}
