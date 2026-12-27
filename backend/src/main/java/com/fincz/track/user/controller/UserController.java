package com.fincz.track.user.controller;

import com.fincz.track.user.dto.UserDtos.UserResponse;
import com.fincz.track.user.dto.UserDtos.UserUpdateRequest;
import com.fincz.track.user.entity.SecurityAuditLog;
import com.fincz.track.user.service.SecurityAuditService;
import com.fincz.track.user.service.UserService;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.util.List;

@RestController
@RequestMapping("/users")
@Tag(name = "Users", description = "User profile and preferences")
public class UserController {

    private final UserService userService;
    private final SecurityAuditService auditService;

    public UserController(UserService userService, SecurityAuditService auditService) {
        this.userService = userService;
        this.auditService = auditService;
    }

    @GetMapping("/me")
    public ResponseEntity<UserResponse> getProfile(@AuthenticationPrincipal String email) {
        return ResponseEntity.ok(userService.getProfile(email));
    }

    @GetMapping("/me/audit-logs")
    public ResponseEntity<List<SecurityAuditLog>> getAuditLogs(@AuthenticationPrincipal String email) {
        return ResponseEntity.ok(auditService.getRecentForUser(email));
    }

    @PutMapping("/me")
    public ResponseEntity<UserResponse> updateProfile(
            @AuthenticationPrincipal String email,
            @Valid @RequestBody UserUpdateRequest req) {
        return ResponseEntity.ok(userService.updateProfile(email, req));
    }

    @PostMapping(value = "/me/avatar", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<UserResponse> uploadAvatar(
            @AuthenticationPrincipal String email,
            @RequestParam("file") MultipartFile file) {
        return ResponseEntity.ok(userService.uploadAvatar(email, file));
    }
}
