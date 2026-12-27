package com.fincz.track.user.service;

import com.fincz.track.user.entity.SecurityAuditLog;
import com.fincz.track.user.repository.SecurityAuditLogRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.List;

@Service
public class SecurityAuditService {

    private final SecurityAuditLogRepository repository;

    public SecurityAuditService(SecurityAuditLogRepository repository) {
        this.repository = repository;
    }

    /**
     * Persists security events in a separate transaction so failed logins/lockouts
     * are still recorded even if the outer call throws an ApiException.
     */
    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void record(String email, String eventType, String details) {
        if (email == null || email.isBlank()) {
            return;
        }
        SecurityAuditLog entry = new SecurityAuditLog();
        entry.setUserEmail(email.trim().toLowerCase());
        entry.setEventType(eventType);
        entry.setDetails(details);
        entry.setCreatedAt(LocalDateTime.now());
        repository.save(entry);
    }

    public List<SecurityAuditLog> getRecentForUser(String email) {
        return repository.findTop20ByUserEmailOrderByCreatedAtDesc(email.trim().toLowerCase());
    }
}
