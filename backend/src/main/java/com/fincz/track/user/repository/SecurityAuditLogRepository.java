package com.fincz.track.user.repository;

import com.fincz.track.user.entity.SecurityAuditLog;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface SecurityAuditLogRepository extends JpaRepository<SecurityAuditLog, Long> {
    List<SecurityAuditLog> findTop20ByUserEmailOrderByCreatedAtDesc(String userEmail);
}
