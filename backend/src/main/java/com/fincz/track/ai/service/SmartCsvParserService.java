package com.fincz.track.ai.service;

import com.fincz.track.ai.dto.AiDtos.ParsedInvestmentRow;
import com.fincz.track.ai.dto.AiDtos.SmartCsvParseResponse;
import com.fincz.track.common.exception.ApiException;
import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import org.apache.commons.csv.CSVFormat;
import org.apache.commons.csv.CSVParser;
import org.apache.commons.csv.CSVRecord;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

@Service
public class SmartCsvParserService {

    private static final int MAX_CSV_ROWS = 1_000;

    public SmartCsvParseResponse parse(MultipartFile file) {
        List<ParsedInvestmentRow> rows = new ArrayList<>();
        List<String> warnings = new ArrayList<>();
        List<String> headers = List.of();

        try (BufferedReader reader = new BufferedReader(new InputStreamReader(file.getInputStream(), StandardCharsets.UTF_8));
             CSVParser parser = CSVFormat.DEFAULT.builder().setHeader().setSkipHeaderRecord(true).setTrim(true).build().parse(reader)) {

            headers = new ArrayList<>(parser.getHeaderNames());
            int lineNum = 1;
            for (CSVRecord rec : parser) {
                if (rows.size() >= MAX_CSV_ROWS) {
                    warnings.add("Stopped after " + MAX_CSV_ROWS + " rows (maximum limit reached)");
                    break;
                }
                lineNum++;
                String symbol = findValue(rec, "symbol", "ticker", "tradingsymbol", "scrip", "code");
                String name = findValue(rec, "name", "instrument", "company", "fund_name", "stock");
                if ((symbol == null || symbol.isBlank()) && (name == null || name.isBlank())) {
                    warnings.add("Row " + lineNum + ": skipped missing symbol/name");
                    continue;
                }
                if (symbol == null || symbol.isBlank()) {
                    symbol = name.replaceAll("\\s+", "_").toUpperCase(Locale.ROOT);
                }
                if (name == null || name.isBlank()) {
                    name = symbol;
                }

                String rawType = findValue(rec, "type", "asset_type", "category", "segment");
                String type = inferType(rawType, name, symbol);
                BigDecimal units = parseDecimal(findValue(rec, "units", "qty", "quantity", "shares"), BigDecimal.ONE);
                BigDecimal buyPrice = parseDecimal(findValue(rec, "buyprice", "buy_price", "avg_price", "average_price", "price", "cost"), new BigDecimal("100.00"));
                LocalDate purchaseDate = parseDate(findValue(rec, "purchasedate", "purchase_date", "date", "trade_date"));
                double confidence = (rawType != null && !rawType.isBlank()) ? 0.96 : 0.84;

                rows.add(new ParsedInvestmentRow(type, name, symbol.toUpperCase(Locale.ROOT), units, buyPrice, purchaseDate, confidence));
            }
        } catch (Exception e) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Could not parse CSV statement: " + e.getMessage());
        }

        return new SmartCsvParseResponse(rows, headers, "smart-heuristic-mapper", warnings);
    }

    private String findValue(CSVRecord rec, String... candidates) {
        for (String candidate : candidates) {
            for (String h : rec.toMap().keySet()) {
                if (h.replaceAll("[\\s_-]+", "").equalsIgnoreCase(candidate.replaceAll("[\\s_-]+", ""))) {
                    return rec.get(h);
                }
            }
        }
        return null;
    }

    private String inferType(String rawType, String name, String symbol) {
        String combined = ((rawType != null ? rawType : "") + " " + name + " " + symbol).toUpperCase(Locale.ROOT);
        if (combined.contains("ELSS") || combined.contains("TAX SAVER")) return "ELSS";
        if (combined.contains("NPS")) return "NPS";
        if (combined.contains("ETF") || combined.contains("BEES")) return "ETF";
        if (combined.contains("BOND") || combined.contains("SGB") || combined.contains("GILT")) return "BONDS";
        if (combined.contains("MUTUAL") || combined.contains("FLEXI") || combined.contains("INDEX") || combined.contains("FUND")) return "MUTUAL_FUNDS";
        return "STOCKS";
    }

    private BigDecimal parseDecimal(String val, BigDecimal fallback) {
        if (val == null || val.isBlank()) return fallback;
        String cleaned = val.replaceAll("[^0-9.]", "");
        if (cleaned.isEmpty()) return fallback;
        try {
            return new BigDecimal(cleaned);
        } catch (NumberFormatException e) {
            return fallback;
        }
    }

    private LocalDate parseDate(String val) {
        if (val == null || val.isBlank()) return LocalDate.now().minusMonths(6);
        try {
            return LocalDate.parse(val.trim());
        } catch (Exception e) {
            return LocalDate.now().minusMonths(6);
        }
    }
}
