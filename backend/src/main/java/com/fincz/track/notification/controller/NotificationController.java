package com.fincz.track.notification.controller;

import com.fincz.track.notification.entity.Notification;
import com.fincz.track.notification.service.NotificationService;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/notifications")
@Tag(name = "Notifications", description = "Portfolio alerts and tax reminders")
public class NotificationController {

    private final NotificationService notificationService;

    public NotificationController(NotificationService notificationService) {
        this.notificationService = notificationService;
    }

    @GetMapping
    public ResponseEntity<List<Notification>> getUserNotifications(@AuthenticationPrincipal String email) {
        return ResponseEntity.ok(notificationService.getForUser(email));
    }

    @PostMapping("/send")
    public ResponseEntity<Notification> send(
            @AuthenticationPrincipal String email,
            @RequestBody Map<String, String> body) {
        return ResponseEntity.ok(notificationService.send(
                email,
                body.getOrDefault("type", "SYSTEM"),
                body.getOrDefault("title", "Alert"),
                body.getOrDefault("message", "")
        ));
    }

    @GetMapping("/test")
    public ResponseEntity<String> test() {
        return ResponseEntity.ok("Notification module is healthy");
    }
}
