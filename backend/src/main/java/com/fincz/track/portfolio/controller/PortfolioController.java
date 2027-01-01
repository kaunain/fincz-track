package com.fincz.track.portfolio.controller;

import com.fincz.track.common.exception.ApiException;
import com.fincz.track.portfolio.dto.PortfolioDtos.*;
import com.fincz.track.portfolio.service.FinancialAnalyticsService;
import com.fincz.track.portfolio.service.PortfolioService;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Map;
import java.util.Set;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

@RestController
@RequestMapping("/portfolio")
@Tag(name = "Portfolio", description = "Holdings CRUD, Net Worth, Analytics, Projections, and CSV Import/Export")
public class PortfolioController {

    private static final Set<String> ALLOWED_SORT_FIELDS = Set.of(
            "name", "symbol", "type", "units", "buyPrice", "currentPrice", "purchaseDate", "createdAt"
    );

    private final PortfolioService portfolioService;
    private final FinancialAnalyticsService analyticsService;

    public PortfolioController(PortfolioService portfolioService, FinancialAnalyticsService analyticsService) {
        this.portfolioService = portfolioService;
        this.analyticsService = analyticsService;
    }

    @PostMapping("/add")
    public ResponseEntity<PortfolioResponse> addInvestment(
            @AuthenticationPrincipal String email,
            @Valid @RequestBody AddInvestmentRequest request) {
        return ResponseEntity.ok(portfolioService.addInvestment(email, request));
    }

    @GetMapping
    public ResponseEntity<Page<PortfolioResponse>> getPortfolio(
            @AuthenticationPrincipal String email,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "50") int size,
            @RequestParam(defaultValue = "name,asc") String sort) {
        int safePage = Math.max(page, 0);
        int safeSize = Math.min(Math.max(size, 1), 100);
        String[] parts = sort.split(",");
        String sortField = ALLOWED_SORT_FIELDS.contains(parts[0]) ? parts[0] : "name";
        Sort.Direction dir = parts.length > 1 && "desc".equalsIgnoreCase(parts[1]) ? Sort.Direction.DESC : Sort.Direction.ASC;
        return ResponseEntity.ok(portfolioService.getPortfolio(email, PageRequest.of(safePage, safeSize, Sort.by(dir, sortField))));
    }

    @GetMapping("/type/{type}")
    public ResponseEntity<List<PortfolioResponse>> getByType(
            @AuthenticationPrincipal String email,
            @PathVariable String type) {
        return ResponseEntity.ok(portfolioService.getByType(email, type));
    }

    @PutMapping("/{id}")
    public ResponseEntity<PortfolioResponse> updateInvestment(
            @AuthenticationPrincipal String email,
            @PathVariable Long id,
            @Valid @RequestBody AddInvestmentRequest request) {
        return ResponseEntity.ok(portfolioService.updateInvestment(email, id, request));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deleteInvestment(
            @AuthenticationPrincipal String email,
            @PathVariable Long id) {
        portfolioService.deleteInvestment(email, id);
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/bulk")
    public ResponseEntity<Map<String, Integer>> bulkAdd(
            @AuthenticationPrincipal String email,
            @Valid @RequestBody List<AddInvestmentRequest> requests) {
        if (requests.size() > 500) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Maximum 500 investments per bulk request");
        }
        int count = portfolioService.bulkAdd(email, requests);
        return ResponseEntity.ok(Map.of("imported", count));
    }

    @PostMapping("/import")
    public ResponseEntity<Map<String, Object>> importCsv(
            @AuthenticationPrincipal String email,
            @RequestParam("file") MultipartFile file) {
        int count = portfolioService.importCsv(email, file);
        return ResponseEntity.ok(Map.of("message", "Imported successfully", "count", count));
    }

    @PutMapping("/prices")
    public ResponseEntity<Map<String, Integer>> syncPrices(@AuthenticationPrincipal String email) {
        int updated = portfolioService.syncUserPrices(email);
        return ResponseEntity.ok(Map.of("updated", updated));
    }

    @GetMapping("/networth")
    public ResponseEntity<NetWorthResponse> getNetWorth(@AuthenticationPrincipal String email) {
        return ResponseEntity.ok(portfolioService.getNetWorth(email));
    }

    @GetMapping("/analytics/summary")
    public ResponseEntity<AnalyticsResponse> getAnalyticsSummary(@AuthenticationPrincipal String email) {
        return ResponseEntity.ok(analyticsService.getPortfolioAnalytics(email));
    }

    @GetMapping("/analytics/projection")
    public ResponseEntity<ProjectionResponse> projectFutureValue(
            @AuthenticationPrincipal String email,
            @RequestParam(defaultValue = "10") int years,
            @RequestParam(defaultValue = "10000") BigDecimal monthly) {
        if (years < 1 || years > 60) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Years must be between 1 and 60");
        }
        if (monthly == null || monthly.compareTo(BigDecimal.ZERO) < 0 || monthly.compareTo(new BigDecimal("100000000")) > 0) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Monthly contribution must be between 0 and 100000000");
        }
        return ResponseEntity.ok(analyticsService.projectFutureValue(email, years, monthly));
    }

    @GetMapping("/export-market-registry")
    public ResponseEntity<byte[]> exportMarketRegistry(@AuthenticationPrincipal String email) {
        byte[] csv = portfolioService.exportMarketRegistryCsv(email).getBytes(StandardCharsets.UTF_8);
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"fincz-track-market-registry.csv\"")
                .contentType(MediaType.parseMediaType("text/csv"))
                .body(csv);
    }
}
