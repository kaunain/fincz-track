package com.fincz.track.portfolio.service;

import com.fincz.track.common.exception.ApiException;
import com.fincz.track.market.service.MarketDataService;
import com.fincz.track.portfolio.dto.PortfolioDtos.AddInvestmentRequest;
import com.fincz.track.portfolio.dto.PortfolioDtos.NetWorthResponse;
import com.fincz.track.portfolio.dto.PortfolioDtos.PortfolioResponse;
import com.fincz.track.portfolio.entity.Investment;
import com.fincz.track.portfolio.repository.InvestmentRepository;
import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.apache.commons.csv.CSVFormat;
import org.apache.commons.csv.CSVParser;
import org.apache.commons.csv.CSVRecord;
import org.springframework.cache.annotation.CacheEvict;
import org.springframework.cache.annotation.Cacheable;
import org.springframework.cache.annotation.Caching;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

@Service
public class PortfolioService {

    private final InvestmentRepository repository;
    private final MarketDataService marketDataService;

    public PortfolioService(InvestmentRepository repository, MarketDataService marketDataService) {
        this.repository = repository;
        this.marketDataService = marketDataService;
    }

    @Transactional
    @Caching(evict = {
        @CacheEvict(value = {"portfolioList", "portfolioByType", "netWorth", "analyticsSummary"}, allEntries = true)
    })
    public PortfolioResponse addInvestment(String userEmail, AddInvestmentRequest req) {
        BigDecimal livePrice = req.currentPrice() != null
                ? req.currentPrice()
                : marketDataService.getStockPrice(req.symbol()).price();

        Investment inv = new Investment();
        inv.setUserEmail(userEmail);
        inv.setType(req.type().toUpperCase());
        inv.setName(req.name());
        inv.setSymbol(req.symbol().toUpperCase());
        inv.setUnits(req.units());
        inv.setBuyPrice(req.buyPrice());
        inv.setCurrentPrice(livePrice != null ? livePrice : req.buyPrice());
        inv.setPurchaseDate(req.purchaseDate());
        inv.setBroker(normalizeOptional(req.broker()));
        inv.setNotes(normalizeOptional(req.notes()));
        return mapToResponse(repository.save(inv));
    }

    @Cacheable(value = "portfolioList", key = "#userEmail + '-' + #pageable.pageNumber + '-' + #pageable.pageSize + '-' + #pageable.sort")
    public Page<PortfolioResponse> getPortfolio(String userEmail, Pageable pageable) {
        return repository.findByUserEmail(userEmail, pageable).map(this::mapToResponse);
    }

    public List<PortfolioResponse> getAllForUser(String userEmail) {
        return repository.findByUserEmail(userEmail).stream().map(this::mapToResponse).toList();
    }

    @Cacheable(value = "portfolioByType", key = "#userEmail + '-' + #type")
    public List<PortfolioResponse> getByType(String userEmail, String type) {
        return repository.findByUserEmailAndTypeIgnoreCase(userEmail, type).stream().map(this::mapToResponse).toList();
    }

    @Transactional
    @Caching(evict = {
        @CacheEvict(value = {"portfolioList", "portfolioByType", "netWorth", "analyticsSummary"}, allEntries = true)
    })
    public PortfolioResponse updateInvestment(String userEmail, Long id, AddInvestmentRequest req) {
        Investment inv = repository.findByIdAndUserEmail(id, userEmail)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Investment not found"));
        inv.setType(req.type().toUpperCase());
        inv.setName(req.name());
        inv.setSymbol(req.symbol().toUpperCase());
        inv.setUnits(req.units());
        inv.setBuyPrice(req.buyPrice());
        if (req.currentPrice() != null) {
            inv.setCurrentPrice(req.currentPrice());
        }
        inv.setPurchaseDate(req.purchaseDate());
        inv.setBroker(normalizeOptional(req.broker()));
        inv.setNotes(normalizeOptional(req.notes()));
        inv.setUpdatedAt(LocalDateTime.now());
        return mapToResponse(repository.save(inv));
    }

    @Transactional
    @Caching(evict = {
        @CacheEvict(value = {"portfolioList", "portfolioByType", "netWorth", "analyticsSummary"}, allEntries = true)
    })
    public void deleteInvestment(String userEmail, Long id) {
        Investment inv = repository.findByIdAndUserEmail(id, userEmail)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Investment not found"));
        repository.delete(inv);
    }

    @Transactional
    @Caching(evict = {
        @CacheEvict(value = {"portfolioList", "portfolioByType", "netWorth", "analyticsSummary"}, allEntries = true)
    })
    public int bulkAdd(String userEmail, List<AddInvestmentRequest> requests) {
        for (AddInvestmentRequest req : requests) {
            addInvestment(userEmail, req);
        }
        return requests.size();
    }

    @Transactional
    @Caching(evict = {
        @CacheEvict(value = {"portfolioList", "portfolioByType", "netWorth", "analyticsSummary"}, allEntries = true)
    })
    public int syncUserPrices(String userEmail) {
        List<Investment> list = repository.findByUserEmail(userEmail);
        for (Investment inv : list) {
            var price = marketDataService.refreshSymbol(inv.getSymbol());
            inv.setCurrentPrice(price.price());
            inv.setUpdatedAt(LocalDateTime.now());
        }
        repository.saveAll(list);
        return list.size();
    }

    private static final long MAX_CSV_BYTES = 1024 * 1024;
    private static final int MAX_CSV_ROWS = 1_000;

    @Transactional
    @Caching(evict = {
        @CacheEvict(value = {"portfolioList", "portfolioByType", "netWorth", "analyticsSummary"}, allEntries = true)
    })
    public int importCsv(String userEmail, MultipartFile file) {
        if (file == null || file.isEmpty()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "CSV file is required");
        }
        if (file.getSize() > MAX_CSV_BYTES) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "CSV file exceeds 1 MB limit");
        }
        int count = 0;
        try (BufferedReader reader = new BufferedReader(new InputStreamReader(file.getInputStream(), StandardCharsets.UTF_8));
             CSVParser parser = CSVFormat.DEFAULT.builder().setHeader().setSkipHeaderRecord(true).setTrim(true).build().parse(reader)) {
            for (CSVRecord rec : parser) {
                if (count >= MAX_CSV_ROWS) {
                    throw new ApiException(HttpStatus.BAD_REQUEST, "CSV exceeds maximum of 1000 rows");
                }
                String symbol = getCol(rec, "symbol", "ticker", "instrument");
                if (symbol == null || symbol.isBlank()) continue;
                String name = getCol(rec, "name", "instrument", "symbol");
                String type = getCol(rec, "type", "asset_type", "category");
                BigDecimal units = new BigDecimal(orDefault(getCol(rec, "units", "qty", "quantity"), "1"));
                BigDecimal buyPrice = new BigDecimal(orDefault(getCol(rec, "buyPrice", "buy_price", "avg_price", "price"), "100"));
                addInvestment(userEmail, new AddInvestmentRequest(
                        type != null && !type.isBlank() ? type : "STOCKS",
                        name != null && !name.isBlank() ? name : symbol,
                        symbol,
                        units,
                        buyPrice,
                        null,
                        LocalDate.now().minusMonths(6),
                        normalizeOptional(getCol(rec, "broker", "platform")),
                        normalizeOptional(getCol(rec, "notes", "note", "tag"))
                ));
                count++;
            }
        } catch (Exception e) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Invalid CSV file: " + e.getMessage());
        }
        return count;
    }

    @Cacheable(value = "netWorth", key = "#userEmail")
    public NetWorthResponse getNetWorth(String userEmail) {
        List<Investment> list = repository.findByUserEmail(userEmail);
        BigDecimal totalInv = BigDecimal.ZERO;
        BigDecimal currentVal = BigDecimal.ZERO;
        Map<String, BigDecimal> byType = new LinkedHashMap<>();

        for (Investment inv : list) {
            BigDecimal ti = inv.getTotalInvestment();
            BigDecimal cv = inv.getCurrentValue();
            totalInv = totalInv.add(ti);
            currentVal = currentVal.add(cv);
            byType.merge(inv.getType(), cv, BigDecimal::add);
        }

        BigDecimal pnl = currentVal.subtract(totalInv);
        BigDecimal returnPct = totalInv.compareTo(BigDecimal.ZERO) > 0
                ? pnl.divide(totalInv, 4, RoundingMode.HALF_UP).multiply(BigDecimal.valueOf(100)).setScale(2, RoundingMode.HALF_UP)
                : BigDecimal.ZERO;

        return new NetWorthResponse(
                totalInv.setScale(2, RoundingMode.HALF_UP),
                currentVal.setScale(2, RoundingMode.HALF_UP),
                pnl.setScale(2, RoundingMode.HALF_UP),
                returnPct,
                list.size(),
                byType
        );
    }

    public String exportMarketRegistryCsv(String userEmail) {
        StringBuilder sb = new StringBuilder("symbol,name,type,current_price\n");
        for (Investment inv : repository.findByUserEmail(userEmail)) {
            sb.append(sanitizeCsvCell(inv.getSymbol())).append(',')
              .append(sanitizeCsvCell(inv.getName().replace(",", " "))).append(',')
              .append(sanitizeCsvCell(inv.getType())).append(',')
              .append(inv.getCurrentPrice()).append('\n');
        }
        return sb.toString();
    }

    private String sanitizeCsvCell(String value) {
        if (value == null) return "";
        String cleaned = value.replace("\r", " ").replace("\n", " ").trim();
        if (!cleaned.isEmpty() && "=+-@\t".indexOf(cleaned.charAt(0)) >= 0) {
            return "'" + cleaned;
        }
        return cleaned;
    }

    private String getCol(CSVRecord rec, String... candidates) {
        for (String c : candidates) {
            for (String header : rec.toMap().keySet()) {
                if (header.equalsIgnoreCase(c)) {
                    return rec.get(header);
                }
            }
        }
        return null;
    }

    private String orDefault(String val, String fallback) {
        return (val == null || val.isBlank()) ? fallback : val.replaceAll("[^0-9.]", "");
    }

    private String normalizeOptional(String val) {
        return (val == null || val.isBlank()) ? null : val.trim();
    }

    private PortfolioResponse mapToResponse(Investment inv) {
        BigDecimal ti = inv.getTotalInvestment().setScale(2, RoundingMode.HALF_UP);
        BigDecimal cv = inv.getCurrentValue().setScale(2, RoundingMode.HALF_UP);
        BigDecimal pnl = cv.subtract(ti);
        BigDecimal pct = ti.compareTo(BigDecimal.ZERO) > 0
                ? pnl.divide(ti, 4, RoundingMode.HALF_UP).multiply(BigDecimal.valueOf(100)).setScale(2, RoundingMode.HALF_UP)
                : BigDecimal.ZERO;
        return new PortfolioResponse(
                inv.getId(), inv.getType(), inv.getName(), inv.getSymbol(),
                inv.getUnits(), inv.getBuyPrice(), inv.getCurrentPrice(),
                ti, cv, pnl, pct, inv.getPurchaseDate(), inv.getBroker(), inv.getNotes()
        );
    }
}
