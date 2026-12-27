package com.fincz.track.portfolio.service;

import com.fincz.track.portfolio.repository.InvestmentRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.math.BigDecimal;
import java.time.LocalDate;

import static org.assertj.core.api.Assertions.assertThat;

@ExtendWith(MockitoExtension.class)
class FinancialAnalyticsServiceTest {

    @Mock
    private InvestmentRepository repository;

    @Test
    void calculatesPositiveCagrForAppreciatingAsset() {
        FinancialAnalyticsService service = new FinancialAnalyticsService(repository);
        BigDecimal cagr = service.calculateCagr(
                new BigDecimal("100.00"),
                new BigDecimal("121.00"),
                LocalDate.now().minusYears(2)
        );

        assertThat(cagr).isBetween(new BigDecimal("9.50"), new BigDecimal("10.50"));
    }
}
