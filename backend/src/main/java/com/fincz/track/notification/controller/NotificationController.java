package com.fincz.track.notification.controller;

import com.fincz.track.notification.entity.Notification;
import com.fincz.track.notification.service.NotificationService;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/notifications")
@Tag(name = "Notifications", description = "Portfolio alerts and tax reminders")
public class NotificationController {

    private final NotificationService notificationService;

    public NotificationController(NotificationService notificationService) {
        this.notificationService = notificationService;
    }

    public record SendNotificationRequest(
            @Size(max = 40) String type,
            @NotBlank @Size(max = 120) String title,
            @NotBlank @Size(max = 500) String message
    ) {}

    @GetMapping
    public ResponseEntity<List<Notification>> getUserNotifications(@AuthenticationPrincipal String email) {
        return ResponseEntity.ok(notificationService.getForUser(email));
    }

    @PostMapping("/send")
    public ResponseEntity<Notification> send(
            @AuthenticationPrincipal String email,
            @Valid @RequestBody SendNotificationRequest body) {
        String type = body.type() != null && !body.type().isBlank() ? body.type().trim() : "SYSTEM";
        return ResponseEntity.ok(notificationService.send(
                email,
                type,
                body.title().trim(),
                body.message().trim()
        ));
    }

    @GetMapping("/test")
    public ResponseEntity<String> test() {
        return ResponseEntity.ok("Notification module is healthy");
    }
}
