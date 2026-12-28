package com.fincz.track.user.repository;

import com.fincz.track.user.entity.SecurityAuditLog;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface SecurityAuditLogRepository extends JpaRepository<SecurityAuditLog, Long> {
    List<SecurityAuditLog> findTop20ByUserEmailOrderByCreatedAtDesc(String userEmail);
}
