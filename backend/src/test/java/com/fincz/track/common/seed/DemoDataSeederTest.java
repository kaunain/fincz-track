package com.fincz.track.common.seed;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.fincz.track.notification.repository.NotificationRepository;
import com.fincz.track.notification.service.NotificationService;
import com.fincz.track.portfolio.repository.InvestmentRepository;
import com.fincz.track.user.repository.SecurityAuditLogRepository;
import com.fincz.track.user.repository.UserRepository;
import com.fincz.track.user.service.AuthService;
import org.junit.jupiter.api.Test;
import org.springframework.security.crypto.password.PasswordEncoder;

class DemoDataSeederTest {

    @Test
    void resetAllDataAndReseedClearsAllTablesAndSeedsDemoAccount() {
        UserRepository userRepo = mock(UserRepository.class);
        InvestmentRepository invRepo = mock(InvestmentRepository.class);
        NotificationRepository notifRepo = mock(NotificationRepository.class);
        SecurityAuditLogRepository auditRepo = mock(SecurityAuditLogRepository.class);
        NotificationService notifService = mock(NotificationService.class);
        PasswordEncoder encoder = mock(PasswordEncoder.class);
        when(encoder.encode(any())).thenReturn("hashed");

        DemoDataSeeder seeder = new DemoDataSeeder(
                userRepo, invRepo, notifRepo, auditRepo, notifService, encoder, true, "", "");

        seeder.resetAllDataAndReseed();

        verify(notifRepo, times(1)).deleteAllInBatch();
        verify(invRepo, times(1)).deleteAllInBatch();
        verify(auditRepo, times(1)).deleteAllInBatch();
        verify(userRepo, times(1)).deleteAllInBatch();
        verify(userRepo, times(1)).save(any());
        verify(invRepo, times(1)).saveAll(anyList());
        verify(notifService, times(2)).send(eq(AuthService.DEMO_EMAIL), any(), any(), any());
    }
}
