package com.fincz.track.market.controller;

import com.fincz.track.common.exception.ApiException;
import com.fincz.track.market.dto.MarketDtos.StockPriceResponse;
import com.fincz.track.market.dto.MarketDtos.SyncStatusResponse;
import com.fincz.track.market.service.MarketDataService;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.regex.Pattern;

@RestController
@RequestMapping("/market")
@Tag(name = "Market Data", description = "Live stock/fund price lookups with Caffeine cache and fallback")
public class MarketDataController {

    private static final Pattern SYMBOL_PATTERN = Pattern.compile("^[A-Za-z0-9._-]{1,30}$");

    private final MarketDataService marketDataService;

    public MarketDataController(MarketDataService marketDataService) {
        this.marketDataService = marketDataService;
    }

    @GetMapping("/price/{symbol}")
    public ResponseEntity<StockPriceResponse> getStockPrice(@PathVariable String symbol) {
        if (symbol == null || !SYMBOL_PATTERN.matcher(symbol.trim()).matches()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Invalid market symbol format");
        }
        return ResponseEntity.ok(marketDataService.getStockPrice(symbol.trim()));
    }

    @GetMapping("/sync/status")
    public ResponseEntity<SyncStatusResponse> getSyncStatus() {
        return ResponseEntity.ok(marketDataService.getSyncStatus());
    }

    @GetMapping("/test")
    public ResponseEntity<String> test() {
        return ResponseEntity.ok("Market Data module is healthy");
    }
}
