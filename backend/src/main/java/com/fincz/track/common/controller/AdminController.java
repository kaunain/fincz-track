package com.fincz.track.common.controller;

import com.fincz.track.common.seed.DemoDataSeeder;
import com.fincz.track.market.repository.StockPriceRepository;
import com.fincz.track.portfolio.repository.InvestmentRepository;
import com.fincz.track.user.repository.UserRepository;
import com.fincz.track.user.service.SecurityAuditService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.time.Instant;
import java.util.Map;

@RestController
@RequestMapping("/admin")
@PreAuthorize("hasRole('ADMIN')")
@Tag(name = "SaaS Admin", description = "Privileged operational endpoints for platform administrators")
public class AdminController {

    private final UserRepository userRepository;
    private final InvestmentRepository investmentRepository;
    private final StockPriceRepository stockPriceRepository;
    private final DemoDataSeeder demoDataSeeder;
    private final SecurityAuditService auditService;
    private final boolean autoResetEnabled;

    public AdminController(
            UserRepository userRepository,
            InvestmentRepository investmentRepository,
            StockPriceRepository stockPriceRepository,
            DemoDataSeeder demoDataSeeder,
            SecurityAuditService auditService,
            @Value("${fincz.demo.auto-reset-enabled:true}") boolean autoResetEnabled) {
        this.userRepository = userRepository;
        this.investmentRepository = investmentRepository;
        this.stockPriceRepository = stockPriceRepository;
        this.demoDataSeeder = demoDataSeeder;
        this.auditService = auditService;
        this.autoResetEnabled = autoResetEnabled;
    }

    @GetMapping("/stats")
    @Operation(summary = "Platform usage and cache metrics (Admin only)")
    public ResponseEntity<Map<String, Object>> getPlatformStats() {
        return ResponseEntity.ok(Map.of(
                "usersCount", userRepository.count(),
                "holdingsCount", investmentRepository.count(),
                "cachedSymbolsCount", stockPriceRepository.count(),
                "sandboxAutoResetEnabled", autoResetEnabled,
                "timestamp", Instant.now().toString()
        ));
    }

    @PostMapping("/sandbox/reset")
    @Operation(summary = "Manually trigger public sandbox reset (Admin only)")
    public ResponseEntity<Map<String, String>> triggerSandboxReset(@AuthenticationPrincipal String adminEmail) {
        demoDataSeeder.resetAllDataAndReseed();
        auditService.record(adminEmail, "ADMIN_SANDBOX_RESET", "Manual sandbox reset triggered by admin");
        return ResponseEntity.ok(Map.of("message", "Sandbox data reset and reseeded"));
    }
}
