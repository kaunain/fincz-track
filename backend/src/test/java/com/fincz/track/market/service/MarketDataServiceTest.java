package com.fincz.track.market.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import com.fincz.track.market.dto.MarketDtos.StockPriceResponse;
import com.fincz.track.market.entity.StockPrice;
import com.fincz.track.market.repository.StockPriceRepository;
import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.Optional;
import org.junit.jupiter.api.Test;

class MarketDataServiceTest {

    @Test
    void returnsCachedOrReferencePricesForIndianStocksMfAndEtfs() {
        StockPriceRepository repo = mock(StockPriceRepository.class);
        when(repo.findBySymbolIgnoreCase(any())).thenReturn(Optional.empty());
        when(repo.save(any(StockPrice.class))).thenAnswer(inv -> inv.getArgument(0));

        MarketDataService service = new MarketDataService(repo, "");

        StockPriceResponse stock = service.getStockPrice("HDFCBANK.NS");
        assertEquals("HDFCBANK.NS", stock.symbol());
        assertTrue(stock.price().compareTo(BigDecimal.ZERO) > 0);

        StockPriceResponse mf = service.getStockPrice("PPFCF");
        assertEquals("PPFCF", mf.symbol());
        assertTrue(mf.price().compareTo(BigDecimal.ZERO) > 0);

        StockPriceResponse etf = service.getStockPrice("NIFTYBEES.NS");
        assertEquals("NIFTYBEES.NS", etf.symbol());
        assertTrue(etf.price().compareTo(BigDecimal.ZERO) > 0);

        // Verify DB cache hit path works cleanly for reference/non-live symbols (e.g. NPS)
        StockPrice cached = new StockPrice();
        cached.setSymbol("NPS_TIER1");
        cached.setPrice(new BigDecimal("42.15"));
        cached.setChangePercent(new BigDecimal("0.45"));
        cached.setSource("indian-reference-cache");
        cached.setUpdatedAt(LocalDateTime.now());
        when(repo.findBySymbolIgnoreCase("NPS_TIER1")).thenReturn(Optional.of(cached));

        StockPriceResponse nps = service.getStockPrice("NPS_TIER1");
        assertEquals(new BigDecimal("42.15"), nps.price());

        assertTrue(service.searchAssets("hd").isEmpty());
        var matches = service.searchAssets("hdfc");
        assertTrue(matches.stream().anyMatch(m -> "HDFCBANK.NS".equals(m.symbol())));
    }
}
