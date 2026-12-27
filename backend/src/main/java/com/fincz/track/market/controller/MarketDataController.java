package com.fincz.track.market.controller;

import com.fincz.track.market.dto.MarketDtos.StockPriceResponse;
import com.fincz.track.market.dto.MarketDtos.SyncStatusResponse;
import com.fincz.track.market.service.MarketDataService;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/market")
@Tag(name = "Market Data", description = "Live stock/fund price lookups with Caffeine cache and fallback")
public class MarketDataController {

    private final MarketDataService marketDataService;

    public MarketDataController(MarketDataService marketDataService) {
        this.marketDataService = marketDataService;
    }

    @GetMapping("/price/{symbol}")
    public ResponseEntity<StockPriceResponse> getStockPrice(@PathVariable String symbol) {
        return ResponseEntity.ok(marketDataService.getStockPrice(symbol));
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
