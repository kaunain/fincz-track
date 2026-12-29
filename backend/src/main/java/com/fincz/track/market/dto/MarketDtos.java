package com.fincz.track.market.dto;

import java.math.BigDecimal;
import java.time.LocalDateTime;

public final class MarketDtos {
    private MarketDtos() {}

    public record StockPriceResponse(
            String symbol,
            BigDecimal price,
            BigDecimal changePercent,
            String source,
            LocalDateTime updatedAt
    ) {}

    public record SyncSummary(
            int totalSymbols,
            int updatedCount,
            String status,
            LocalDateTime syncedAt
    ) {}

    public record SyncStatusResponse(
            boolean inProgress,
            LocalDateTime lastSyncedAt,
            String lastStatus
    ) {}

    public record AssetSearchResult(
            String symbol,
            String name,
            String type,
            String source
    ) {}
}
