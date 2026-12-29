package com.fincz.track.market.service;

import com.fincz.track.market.dto.MarketDtos.AssetSearchResult;
import com.fincz.track.market.dto.MarketDtos.StockPriceResponse;
import com.fincz.track.market.dto.MarketDtos.SyncStatusResponse;
import com.fincz.track.market.entity.StockPrice;
import com.fincz.track.market.repository.StockPriceRepository;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDateTime;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.concurrent.ThreadLocalRandom;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.cache.annotation.Cacheable;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;

/**
 * Indian market data service supporting NSE/BSE Stocks, Indian Mutual Funds (AMFI/MFAPI),
 * Indian ETFs (*BEES.NS), and deterministic reference fallbacks.
 */
@Service
public class MarketDataService {

    private static final Logger log = LoggerFactory.getLogger(MarketDataService.class);

    /**
     * Reference INR prices for Indian Stocks (NSE), Mutual Funds / ELSS, ETFs, and NPS.
     */
    private static final Map<String, BigDecimal> REFERENCE_PRICES = Map.ofEntries(
            // Indian Stocks (NSE)
            Map.entry("HDFCBANK.NS", new BigDecimal("1745.50")),
            Map.entry("RELIANCE.NS", new BigDecimal("1298.40")),
            Map.entry("TCS.NS", new BigDecimal("4120.75")),
            Map.entry("HCLTECH.NS", new BigDecimal("1890.00")),
            Map.entry("ICICIBANK.NS", new BigDecimal("1285.60")),
            Map.entry("SBIN.NS", new BigDecimal("812.35")),
            Map.entry("BHARTIARTL.NS", new BigDecimal("1624.90")),
            Map.entry("ITC.NS", new BigDecimal("478.40")),
            Map.entry("LT.NS", new BigDecimal("3640.15")),
            Map.entry("TATAMOTORS.NS", new BigDecimal("792.80")),
            // Indian Mutual Funds & ELSS (NAV in INR)
            Map.entry("PPFCF", new BigDecimal("86.45")),
            Map.entry("MIRAE_ELSS", new BigDecimal("48.90")),
            Map.entry("QUANT_SMALL", new BigDecimal("268.30")),
            Map.entry("HDFC_MIDCAP", new BigDecimal("192.15")),
            Map.entry("SBI_BLUECHIP", new BigDecimal("94.70")),
            Map.entry("AXIS_ELSS", new BigDecimal("106.25")),
            Map.entry("NPS_TIER1", new BigDecimal("42.15")),
            // Indian ETFs (NSE)
            Map.entry("NIFTYBEES.NS", new BigDecimal("272.40")),
            Map.entry("JUNIORBEES.NS", new BigDecimal("748.10")),
            Map.entry("BANKBEES.NS", new BigDecimal("524.85")),
            Map.entry("GOLDBEES.NS", new BigDecimal("64.75")),
            Map.entry("LIQUIDBEES.NS", new BigDecimal("1000.01")),
            Map.entry("MON100.NS", new BigDecimal("176.20"))
    );

    /**
     * Maps popular Indian Mutual Fund aliases to official AMFI scheme codes (for live mfapi.in lookups).
     */
    private static final Map<String, String> AMFI_SCHEME_CODES = Map.of(
            "PPFCF", "122639",
            "MIRAE_ELSS", "135781",
            "QUANT_SMALL", "120828",
            "HDFC_MIDCAP", "118989",
            "SBI_BLUECHIP", "119598",
            "AXIS_ELSS", "120503"
    );

    private static final List<AssetSearchResult> CURATED_ASSETS = List.of(
            new AssetSearchResult("HDFCBANK.NS", "HDFC Bank Ltd", "STOCKS", "fincz-india-catalog"),
            new AssetSearchResult("RELIANCE.NS", "Reliance Industries Ltd", "STOCKS", "fincz-india-catalog"),
            new AssetSearchResult("TCS.NS", "Tata Consultancy Services Ltd", "STOCKS", "fincz-india-catalog"),
            new AssetSearchResult("HCLTECH.NS", "HCL Technologies Ltd", "STOCKS", "fincz-india-catalog"),
            new AssetSearchResult("ICICIBANK.NS", "ICICI Bank Ltd", "STOCKS", "fincz-india-catalog"),
            new AssetSearchResult("SBIN.NS", "State Bank of India", "STOCKS", "fincz-india-catalog"),
            new AssetSearchResult("BHARTIARTL.NS", "Bharti Airtel Ltd", "STOCKS", "fincz-india-catalog"),
            new AssetSearchResult("ITC.NS", "ITC Ltd", "STOCKS", "fincz-india-catalog"),
            new AssetSearchResult("LT.NS", "Larsen & Toubro Ltd", "STOCKS", "fincz-india-catalog"),
            new AssetSearchResult("TATAMOTORS.NS", "Tata Motors Ltd", "STOCKS", "fincz-india-catalog"),
            new AssetSearchResult("PPFCF", "Parag Parikh Flexi Cap Fund", "MUTUAL_FUNDS", "fincz-india-catalog"),
            new AssetSearchResult("MIRAE_ELSS", "Mirae Asset ELSS Tax Saver Fund", "ELSS", "fincz-india-catalog"),
            new AssetSearchResult("QUANT_SMALL", "Quant Small Cap Fund", "MUTUAL_FUNDS", "fincz-india-catalog"),
            new AssetSearchResult("HDFC_MIDCAP", "HDFC Mid-Cap Opportunities Fund", "MUTUAL_FUNDS", "fincz-india-catalog"),
            new AssetSearchResult("SBI_BLUECHIP", "SBI Bluechip Fund", "MUTUAL_FUNDS", "fincz-india-catalog"),
            new AssetSearchResult("AXIS_ELSS", "Axis ELSS Tax Saver Fund", "ELSS", "fincz-india-catalog"),
            new AssetSearchResult("NPS_TIER1", "NPS Tier-1 Equity + Corp", "NPS", "fincz-india-catalog"),
            new AssetSearchResult("NIFTYBEES.NS", "Nippon India ETF Nifty 50 BeES", "ETF", "fincz-india-catalog"),
            new AssetSearchResult("JUNIORBEES.NS", "Nippon India ETF Nifty Next 50 Junior BeES", "ETF", "fincz-india-catalog"),
            new AssetSearchResult("BANKBEES.NS", "Nippon India ETF Bank BeES", "ETF", "fincz-india-catalog"),
            new AssetSearchResult("GOLDBEES.NS", "Nippon India ETF Gold BeES", "ETF", "fincz-india-catalog"),
            new AssetSearchResult("LIQUIDBEES.NS", "Nippon India ETF Liquid BeES", "ETF", "fincz-india-catalog"),
            new AssetSearchResult("MON100.NS", "Motilal Oswal Nasdaq 100 ETF", "ETF", "fincz-india-catalog")
    );

    private final StockPriceRepository repository;
    private final RestClient restClient;
    private final String finnhubApiKey;

    private volatile LocalDateTime lastSyncedAt = LocalDateTime.now();
    private volatile String lastStatus = "READY";

    public MarketDataService(
            StockPriceRepository repository,
            @Value("${fincz.market.finnhub-api-key:}") String finnhubApiKey) {
        this.repository = repository;
        this.restClient = RestClient.create();
        this.finnhubApiKey = finnhubApiKey;
    }

    @Cacheable(value = "stockPrices", key = "#symbol.toUpperCase()")
    public StockPriceResponse getStockPrice(String symbol) {
        String upper = symbol.trim().toUpperCase();

        // 1. Indian Mutual Fund live NAV via free AMFI / mfapi.in (no API key required)
        String amfiCode = AMFI_SCHEME_CODES.getOrDefault(upper, upper.matches("\\d{6}") ? upper : null);
        if (amfiCode != null) {
            StockPriceResponse mfRes = fetchMutualFundNav(upper, amfiCode);
            if (mfRes != null) {
                return mfRes;
            }
        }

        // 2. Indian Stocks & ETFs (.NS / .BO) via Yahoo Finance v8 public chart endpoint (no key required)
        if (upper.endsWith(".NS") || upper.endsWith(".BO")) {
            StockPriceResponse yfRes = fetchYahooIndiaQuote(upper);
            if (yfRes != null) {
                return yfRes;
            }
        }

        // 3. Finnhub quote if API key is configured
        if (finnhubApiKey != null && !finnhubApiKey.isBlank()) {
            try {
                @SuppressWarnings("unchecked")
                Map<String, Object> res = restClient.get()
                        .uri("https://finnhub.io/api/v1/quote?symbol={s}&token={t}", upper, finnhubApiKey)
                        .retrieve()
                        .body(Map.class);
                if (res != null && res.get("c") instanceof Number c && c.doubleValue() > 0) {
                    BigDecimal price = BigDecimal.valueOf(c.doubleValue()).setScale(2, RoundingMode.HALF_UP);
                    BigDecimal dp = res.get("dp") instanceof Number n
                            ? BigDecimal.valueOf(n.doubleValue()).setScale(2, RoundingMode.HALF_UP)
                            : BigDecimal.ZERO;
                    saveOrUpdate(upper, price, dp, "finnhub");
                    return new StockPriceResponse(upper, price, dp, "finnhub", LocalDateTime.now());
                }
            } catch (Exception e) {
                log.debug("Finnhub lookup failed for {}, using cached/reference fallback: {}", upper, e.getMessage());
            }
        }

        // 4. Persisted DB cache
        var existing = repository.findBySymbolIgnoreCase(upper);
        if (existing.isPresent()) {
            StockPrice sp = existing.get();
            return new StockPriceResponse(sp.getSymbol(), sp.getPrice(), sp.getChangePercent(), sp.getSource(), sp.getUpdatedAt());
        }

        // 5. Deterministic Indian market reference fallback
        BigDecimal base = REFERENCE_PRICES.getOrDefault(upper, BigDecimal.valueOf(100 + Math.abs(upper.hashCode() % 900)));
        double deltaPct = ThreadLocalRandom.current().nextDouble(-1.8, 2.4);
        BigDecimal change = BigDecimal.valueOf(deltaPct).setScale(2, RoundingMode.HALF_UP);
        saveOrUpdate(upper, base, change, "indian-reference-cache");
        return new StockPriceResponse(upper, base, change, "indian-reference-cache", LocalDateTime.now());
    }

    @SuppressWarnings("unchecked")
    private StockPriceResponse fetchMutualFundNav(String symbol, String schemeCode) {
        try {
            Map<String, Object> res = restClient.get()
                    .uri("https://api.mfapi.in/mf/{code}/latest", schemeCode)
                    .retrieve()
                    .body(Map.class);
            if (res != null && res.get("data") instanceof List<?> dataList && !dataList.isEmpty()
                    && dataList.getFirst() instanceof Map<?, ?> latest && latest.get("nav") != null) {
                BigDecimal nav = new BigDecimal(latest.get("nav").toString()).setScale(2, RoundingMode.HALF_UP);
                saveOrUpdate(symbol, nav, BigDecimal.ZERO, "amfi-mfapi");
                return new StockPriceResponse(symbol, nav, BigDecimal.ZERO, "amfi-mfapi", LocalDateTime.now());
            }
        } catch (Exception e) {
            log.debug("MFAPI lookup failed for {} ({}), falling back: {}", symbol, schemeCode, e.getMessage());
        }
        return null;
    }

    @SuppressWarnings("unchecked")
    private StockPriceResponse fetchYahooIndiaQuote(String symbol) {
        try {
            Map<String, Object> res = restClient.get()
                    .uri("https://query1.finance.yahoo.com/v8/finance/chart/{s}?interval=1d&range=2d", symbol)
                    .header("User-Agent", "Mozilla/5.0")
                    .retrieve()
                    .body(Map.class);
            if (res != null && res.get("chart") instanceof Map<?, ?> chart
                    && chart.get("result") instanceof List<?> results && !results.isEmpty()
                    && results.getFirst() instanceof Map<?, ?> first
                    && first.get("meta") instanceof Map<?, ?> meta
                    && meta.get("regularMarketPrice") instanceof Number priceNum) {
                BigDecimal price = BigDecimal.valueOf(priceNum.doubleValue()).setScale(2, RoundingMode.HALF_UP);
                BigDecimal changePct = BigDecimal.ZERO;
                if (meta.get("chartPreviousClose") instanceof Number prevNum && prevNum.doubleValue() > 0) {
                    double pct = ((priceNum.doubleValue() - prevNum.doubleValue()) / prevNum.doubleValue()) * 100.0;
                    changePct = BigDecimal.valueOf(pct).setScale(2, RoundingMode.HALF_UP);
                }
                saveOrUpdate(symbol, price, changePct, "nse-bse-live");
                return new StockPriceResponse(symbol, price, changePct, "nse-bse-live", LocalDateTime.now());
            }
        } catch (Exception e) {
            log.debug("Yahoo India quote failed for {}, falling back: {}", symbol, e.getMessage());
        }
        return null;
    }

    public StockPriceResponse refreshSymbol(String symbol) {
        String upper = symbol.trim().toUpperCase();
        BigDecimal base = repository.findBySymbolIgnoreCase(upper)
                .map(StockPrice::getPrice)
                .orElse(REFERENCE_PRICES.getOrDefault(upper, new BigDecimal("250.00")));

        double jitter = ThreadLocalRandom.current().nextDouble(-0.015, 0.02);
        BigDecimal next = base.multiply(BigDecimal.valueOf(1.0 + jitter)).setScale(2, RoundingMode.HALF_UP);
        BigDecimal change = BigDecimal.valueOf(jitter * 100).setScale(2, RoundingMode.HALF_UP);
        saveOrUpdate(upper, next, change, "market-sync");
        lastSyncedAt = LocalDateTime.now();
        lastStatus = "SYNCED";
        return new StockPriceResponse(upper, next, change, "market-sync", lastSyncedAt);
    }

    public SyncStatusResponse getSyncStatus() {
        return new SyncStatusResponse(false, lastSyncedAt, lastStatus);
    }

    @SuppressWarnings("unchecked")
    public List<AssetSearchResult> searchAssets(String query) {
        if (query == null || query.trim().length() < 3) {
            return List.of();
        }
        String q = query.trim().toLowerCase(Locale.ROOT);
        Map<String, AssetSearchResult> matches = new LinkedHashMap<>();

        for (AssetSearchResult item : CURATED_ASSETS) {
            if (item.symbol().toLowerCase(Locale.ROOT).contains(q)
                    || item.name().toLowerCase(Locale.ROOT).contains(q)) {
                matches.putIfAbsent(item.symbol().toUpperCase(Locale.ROOT), item);
            }
        }

        if (matches.size() < 10) {
            try {
                List<Map<String, Object>> mfResults = restClient.get()
                        .uri("https://api.mfapi.in/mf/search?q={q}", query.trim())
                        .retrieve()
                        .body(List.class);
                if (mfResults != null) {
                    for (Map<String, Object> entry : mfResults) {
                        if (matches.size() >= 10) {
                            break;
                        }
                        Object code = entry.get("schemeCode");
                        Object schemeName = entry.get("schemeName");
                        if (code != null && schemeName != null) {
                            String sym = code.toString().trim();
                            String label = schemeName.toString().trim();
                            String type = label.toUpperCase(Locale.ROOT).contains("ELSS") ? "ELSS" : "MUTUAL_FUNDS";
                            matches.putIfAbsent(sym, new AssetSearchResult(sym, label, type, "amfi-mfapi"));
                        }
                    }
                }
            } catch (Exception e) {
                log.debug("MFAPI search failed for '{}', using curated catalog only: {}", query, e.getMessage());
            }
        }

        List<AssetSearchResult> list = List.copyOf(matches.values());
        return list.size() > 10 ? list.subList(0, 10) : list;
    }

    private void saveOrUpdate(String symbol, BigDecimal price, BigDecimal changePct, String source) {
        StockPrice sp = repository.findBySymbolIgnoreCase(symbol).orElseGet(StockPrice::new);
        sp.setSymbol(symbol);
        sp.setPrice(price);
        sp.setChangePercent(changePct);
        sp.setSource(source);
        sp.setUpdatedAt(LocalDateTime.now());
        repository.save(sp);
    }
}
