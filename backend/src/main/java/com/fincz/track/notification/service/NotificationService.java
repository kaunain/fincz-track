package com.fincz.track.notification.service;

import com.fincz.track.notification.entity.Notification;
import com.fincz.track.notification.repository.NotificationRepository;
import org.springframework.stereotype.Service;

import java.util.List;

@Service
public class NotificationService {

    private final NotificationRepository repository;

    public NotificationService(NotificationRepository repository) {
        this.repository = repository;
    }

    public Notification send(String userEmail, String type, String title, String message) {
        Notification n = new Notification();
        n.setUserEmail(userEmail);
        n.setType(type);
        n.setTitle(title);
        n.setMessage(message);
        return repository.save(n);
    }

    public List<Notification> getForUser(String userEmail) {
        return repository.findByUserEmailOrderByCreatedAtDesc(userEmail);
    }
}
