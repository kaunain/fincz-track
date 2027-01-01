package com.fincz.track.portfolio.dto;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.Map;

public final class PortfolioDtos {
    private PortfolioDtos() {}

    public record AddInvestmentRequest(
            @NotBlank @Size(max = 30) String type,
            @NotBlank @Size(max = 150) String name,
            @NotBlank @Size(max = 30) String symbol,
            @NotNull @DecimalMin("0.0001") BigDecimal units,
            @NotNull @DecimalMin("0.01") BigDecimal buyPrice,
            BigDecimal currentPrice,
            @NotNull LocalDate purchaseDate,
            @Size(max = 60) String broker,
            @Size(max = 250) String notes
    ) {}

    public record PortfolioResponse(
            Long id,
            String type,
            String name,
            String symbol,
            BigDecimal units,
            BigDecimal buyPrice,
            BigDecimal currentPrice,
            BigDecimal totalInvestment,
            BigDecimal currentValue,
            BigDecimal profitLoss,
            BigDecimal returnPercent,
            LocalDate purchaseDate,
            String broker,
            String notes
    ) {}

    public record NetWorthResponse(
            BigDecimal totalInvestment,
            BigDecimal currentValue,
            BigDecimal totalProfitLoss,
            BigDecimal returnPercent,
            int holdingsCount,
            Map<String, BigDecimal> allocationByType
    ) {}

    public record AnalyticsResponse(
            Map<String, BigDecimal> cagrPerAsset,
            Map<String, BigDecimal> concentrationRisk,
            BigDecimal section80cInvested,
            BigDecimal section80ccdInvested,
            LocalDate lastCalculated
    ) {}

    public record ProjectionResponse(
            BigDecimal currentValue,
            BigDecimal projectedValue,
            BigDecimal assumedCagrPercent,
            int years
    ) {}
}
