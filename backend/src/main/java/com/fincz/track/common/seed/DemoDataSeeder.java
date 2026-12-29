package com.fincz.track.common.seed;

import com.fincz.track.notification.repository.NotificationRepository;
import com.fincz.track.notification.service.NotificationService;
import com.fincz.track.portfolio.entity.Investment;
import com.fincz.track.portfolio.repository.InvestmentRepository;
import com.fincz.track.user.entity.User;
import com.fincz.track.user.repository.SecurityAuditLogRepository;
import com.fincz.track.user.repository.UserRepository;
import com.fincz.track.user.service.AuthService;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.CommandLineRunner;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

@Component
public class DemoDataSeeder implements CommandLineRunner {

    private static final Logger log = LoggerFactory.getLogger(DemoDataSeeder.class);

    private final UserRepository userRepository;
    private final InvestmentRepository investmentRepository;
    private final NotificationRepository notificationRepository;
    private final SecurityAuditLogRepository auditLogRepository;
    private final NotificationService notificationService;
    private final PasswordEncoder passwordEncoder;
    private final boolean autoResetEnabled;
    private final String adminEmail;
    private final String adminPassword;

    public DemoDataSeeder(
            UserRepository userRepository,
            InvestmentRepository investmentRepository,
            NotificationRepository notificationRepository,
            SecurityAuditLogRepository auditLogRepository,
            NotificationService notificationService,
            PasswordEncoder passwordEncoder,
            @Value("${fincz.demo.auto-reset-enabled:true}") boolean autoResetEnabled,
            @Value("${fincz.admin.email:}") String adminEmail,
            @Value("${fincz.admin.password:}") String adminPassword) {
        this.userRepository = userRepository;
        this.investmentRepository = investmentRepository;
        this.notificationRepository = notificationRepository;
        this.auditLogRepository = auditLogRepository;
        this.notificationService = notificationService;
        this.passwordEncoder = passwordEncoder;
        this.autoResetEnabled = autoResetEnabled;
        this.adminEmail = adminEmail;
        this.adminPassword = adminPassword;
    }

    @Override
    @Transactional
    public void run(String... args) {
        if (!userRepository.existsByEmail(AuthService.DEMO_EMAIL)) {
            seedDemoAccount();
        }
        seedConfiguredAdmin();
    }

    /**
     * Scheduled 24-hour cleanup for public live deployments.
     * Wipes all user-submitted data and restores the clean demo dataset.
     */
    @Scheduled(cron = "${fincz.demo.reset-cron:0 0 0 * * *}")
    @Transactional
    public void scheduledDailyReset() {
        if (!autoResetEnabled) {
            return;
        }
        log.info("Running scheduled 24-hour public sandbox reset...");
        resetAllDataAndReseed();
    }

    @Transactional
    public void resetAllDataAndReseed() {
        notificationRepository.deleteAllInBatch();
        investmentRepository.deleteAllInBatch();
        auditLogRepository.deleteAllInBatch();
        userRepository.deleteAllInBatch();
        seedDemoAccount();
        seedConfiguredAdmin();
        log.info("Public sandbox reset complete; restored clean demo account {}", AuthService.DEMO_EMAIL);
    }

    private void seedConfiguredAdmin() {
        if (adminEmail == null || adminEmail.isBlank() || adminPassword == null || adminPassword.isBlank()) {
            return;
        }
        String normalized = adminEmail.trim().toLowerCase();
        if (userRepository.existsByEmail(normalized)) {
            return;
        }
        User admin = new User();
        admin.setEmail(normalized);
        admin.setPassword(passwordEncoder.encode(adminPassword));
        admin.setRole("ROLE_ADMIN");
        admin.setFirstName("Platform");
        admin.setLastName("Admin");
        admin.setCurrency("INR");
        userRepository.save(admin);
        log.info("Seeded configured admin account {}", normalized);
    }

    @SuppressWarnings("java:S6437") // Intentional public 1-click sandbox demo credential
    private void seedDemoAccount() {

        User demo = new User();
        demo.setEmail(AuthService.DEMO_EMAIL);
        demo.setPassword(passwordEncoder.encode("Demo@1234"));
        demo.setRole("ROLE_DEMO");
        demo.setFirstName("Admin");
        demo.setLastName("Demo");
        demo.setOccupation("Senior Software Engineer");
        demo.setCity("Jaunpur");
        demo.setCurrency("INR");
        demo.setFinancialGoals("Build long-term wealth with balanced equity, ELSS tax savings, and NPS retirement corpus.");
        userRepository.save(demo);

        List<Investment> sampleHoldings = List.of(
                create(AuthService.DEMO_EMAIL, "STOCKS", "HDFC Bank Ltd", "HDFCBANK.NS", "45", "1490.00", "1745.50", LocalDate.now().minusMonths(18), "Zerodha", "Core banking holding"),
                create(AuthService.DEMO_EMAIL, "STOCKS", "Reliance Industries", "RELIANCE.NS", "60", "1180.00", "1298.40", LocalDate.now().minusMonths(14), "Zerodha", "Long-term compounder"),
                create(AuthService.DEMO_EMAIL, "STOCKS", "Tata Consultancy Services", "TCS.NS", "20", "3550.00", "4120.75", LocalDate.now().minusMonths(22), "Groww", "IT sector anchor"),
                create(AuthService.DEMO_EMAIL, "MUTUAL_FUNDS", "Parag Parikh Flexi Cap", "PPFCF", "1250", "68.20", "86.45", LocalDate.now().minusMonths(20), "Coin", "Monthly SIP"),
                create(AuthService.DEMO_EMAIL, "ETF", "Nippon India ETF Nifty 50 BeES", "NIFTYBEES.NS", "150", "232.00", "272.40", LocalDate.now().minusMonths(15), "Zerodha", "Nifty 50 index core"),
                create(AuthService.DEMO_EMAIL, "ELSS", "Mirae Asset ELSS Tax Saver", "MIRAE_ELSS", "1800", "38.50", "48.90", LocalDate.now().minusMonths(11), "Kuvera", "Section 80C tax saver"),
                create(AuthService.DEMO_EMAIL, "NPS", "NPS Tier-1 Equity + Corp", "NPS_TIER1", "950", "36.00", "42.15", LocalDate.now().minusMonths(16), "NPS CRA", "Section 80CCD(1B)")
        );
        investmentRepository.saveAll(sampleHoldings);

        notificationService.send(AuthService.DEMO_EMAIL, "TAX_REMINDER",
                "Section 80C Opportunity",
                "You have ₹80,700 remaining under Section 80C ELSS limit for this financial year.");
        notificationService.send(AuthService.DEMO_EMAIL, "PORTFOLIO_ALERT",
                "AI Concentration Check",
                "Direct equities represent ~51% of your portfolio. Ask the AI Copilot for rebalancing ideas.");

        log.info("Seeded demo account {} with {} holdings", AuthService.DEMO_EMAIL, sampleHoldings.size());
    }

    private Investment create(
            String email, String type, String name, String symbol,
            String units, String buy, String current, LocalDate date,
            String broker, String notes) {
        Investment inv = new Investment();
        inv.setUserEmail(email);
        inv.setType(type);
        inv.setName(name);
        inv.setSymbol(symbol);
        inv.setUnits(new BigDecimal(units));
        inv.setBuyPrice(new BigDecimal(buy));
        inv.setCurrentPrice(new BigDecimal(current));
        inv.setPurchaseDate(date);
        inv.setBroker(broker);
        inv.setNotes(notes);
        return inv;
    }
}
