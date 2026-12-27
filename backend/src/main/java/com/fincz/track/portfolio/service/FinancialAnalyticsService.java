package com.fincz.track.portfolio.service;

import com.fincz.track.portfolio.dto.PortfolioDtos.AnalyticsResponse;
import com.fincz.track.portfolio.dto.PortfolioDtos.ProjectionResponse;
import com.fincz.track.portfolio.entity.Investment;
import com.fincz.track.portfolio.repository.InvestmentRepository;
import org.springframework.cache.annotation.Cacheable;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

@Service
public class FinancialAnalyticsService {

    private final InvestmentRepository repository;

    public FinancialAnalyticsService(InvestmentRepository repository) {
        this.repository = repository;
    }

    @Cacheable(value = "analyticsSummary", key = "#userEmail")
    public AnalyticsResponse getPortfolioAnalytics(String userEmail) {
        List<Investment> investments = repository.findByUserEmail(userEmail);
        if (investments.isEmpty()) {
            return new AnalyticsResponse(Map.of(), Map.of(), BigDecimal.ZERO, BigDecimal.ZERO, LocalDate.now());
        }

        Map<String, BigDecimal> cagrMap = investments.stream()
                .collect(Collectors.toMap(
                        Investment::getSymbol,
                        inv -> calculateCagr(inv.getBuyPrice(), inv.getCurrentPrice(), inv.getPurchaseDate()),
                        (a, b) -> a,
                        LinkedHashMap::new
                ));

        BigDecimal totalValue = investments.stream()
                .map(Investment::getCurrentValue)
                .reduce(BigDecimal.ZERO, BigDecimal::add);

        Map<String, BigDecimal> concentration = new LinkedHashMap<>();
        if (totalValue.compareTo(BigDecimal.ZERO) > 0) {
            investments.forEach(inv -> {
                BigDecimal pct = inv.getCurrentValue()
                        .divide(totalValue, 4, RoundingMode.HALF_UP)
                        .multiply(BigDecimal.valueOf(100));
                concentration.merge(inv.getType(), pct, BigDecimal::add);
            });
            concentration.replaceAll((k, v) -> v.setScale(2, RoundingMode.HALF_UP));
        }

        BigDecimal section80c = investments.stream()
                .filter(i -> "ELSS".equalsIgnoreCase(i.getType()))
                .map(Investment::getTotalInvestment)
                .reduce(BigDecimal.ZERO, BigDecimal::add)
                .setScale(2, RoundingMode.HALF_UP);

        BigDecimal section80ccd = investments.stream()
                .filter(i -> "NPS".equalsIgnoreCase(i.getType()))
                .map(Investment::getTotalInvestment)
                .reduce(BigDecimal.ZERO, BigDecimal::add)
                .setScale(2, RoundingMode.HALF_UP);

        return new AnalyticsResponse(cagrMap, concentration, section80c, section80ccd, LocalDate.now());
    }

    public ProjectionResponse projectFutureValue(String userEmail, int years, BigDecimal monthlyContribution) {
        List<Investment> investments = repository.findByUserEmail(userEmail);
        BigDecimal currentTotal = investments.stream()
                .map(Investment::getCurrentValue)
                .reduce(BigDecimal.ZERO, BigDecimal::add);

        if (years <= 0) {
            return new ProjectionResponse(currentTotal, currentTotal, BigDecimal.ZERO, years);
        }

        double rate = 0.12; // sensible default 12%
        if (currentTotal.compareTo(BigDecimal.ZERO) > 0) {
            BigDecimal weighted = investments.stream()
                    .map(inv -> {
                        BigDecimal weight = inv.getCurrentValue().divide(currentTotal, 4, RoundingMode.HALF_UP);
                        return calculateCagr(inv.getBuyPrice(), inv.getCurrentPrice(), inv.getPurchaseDate()).multiply(weight);
                    })
                    .reduce(BigDecimal.ZERO, BigDecimal::add);
            double computed = weighted.doubleValue() / 100.0;
            if (computed > 0.02 && computed < 0.45) {
                rate = computed;
            }
        }

        double pv = currentTotal.doubleValue();
        double pmt = monthlyContribution != null ? monthlyContribution.doubleValue() : 0.0;
        double monthlyRate = rate / 12.0;
        int months = years * 12;
        double fv = pv * Math.pow(1 + monthlyRate, months)
                + pmt * ((Math.pow(1 + monthlyRate, months) - 1) / monthlyRate);

        return new ProjectionResponse(
                currentTotal.setScale(2, RoundingMode.HALF_UP),
                BigDecimal.valueOf(fv).setScale(2, RoundingMode.HALF_UP),
                BigDecimal.valueOf(rate * 100).setScale(2, RoundingMode.HALF_UP),
                years
        );
    }

    public BigDecimal calculateCagr(BigDecimal buyPrice, BigDecimal currentPrice, LocalDate purchaseDate) {
        if (buyPrice == null || buyPrice.compareTo(BigDecimal.ZERO) <= 0 || currentPrice == null) {
            return BigDecimal.ZERO;
        }
        long days = Math.max(30, ChronoUnit.DAYS.between(purchaseDate, LocalDate.now()));
        double years = days / 365.25;
        double ratio = currentPrice.doubleValue() / buyPrice.doubleValue();
        double cagr = (Math.pow(ratio, 1.0 / years) - 1.0) * 100.0;
        return BigDecimal.valueOf(cagr).setScale(2, RoundingMode.HALF_UP);
    }
}
