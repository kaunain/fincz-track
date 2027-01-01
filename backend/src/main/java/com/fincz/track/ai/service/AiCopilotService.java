package com.fincz.track.ai.service;

import com.fincz.track.ai.dto.AiDtos.AiCopilotResponse;
import com.fincz.track.portfolio.dto.PortfolioDtos.AnalyticsResponse;
import com.fincz.track.portfolio.dto.PortfolioDtos.NetWorthResponse;
import com.fincz.track.portfolio.service.FinancialAnalyticsService;
import com.fincz.track.portfolio.service.PortfolioService;
import com.github.benmanes.caffeine.cache.Cache;
import com.github.benmanes.caffeine.cache.Caffeine;
import java.math.BigDecimal;
import java.time.Duration;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;

@Service
public class AiCopilotService {

    private static final Logger log = LoggerFactory.getLogger(AiCopilotService.class);
    private static final BigDecimal HIGH_CONCENTRATION = new BigDecimal("50.0");

    private final FinancialAnalyticsService analyticsService;
    private final PortfolioService portfolioService;
    private final AiGuardrailService guardrailService;
    private final RestClient restClient = RestClient.create();
    private final Cache<String, AiCopilotResponse> cache = Caffeine.newBuilder()
            .expireAfterWrite(Duration.ofMinutes(30))
            .maximumSize(1_000)
            .build();

    @Value("${fincz.ai.api-key:}")
    private String apiKey;

    @Value("${fincz.ai.endpoint:https://api.groq.com/openai/v1/chat/completions}")
    private String endpoint;

    @Value("${fincz.ai.model:llama-3.3-70b-versatile}")
    private String model;

    public AiCopilotService(
            FinancialAnalyticsService analyticsService,
            PortfolioService portfolioService,
            AiGuardrailService guardrailService) {
        this.analyticsService = analyticsService;
        this.portfolioService = portfolioService;
        this.guardrailService = guardrailService;
    }

    public AiCopilotResponse ask(String userEmail, String rawQuestion) {
        String sanitized = guardrailService.sanitize(rawQuestion);
        if (guardrailService.isPromptInjection(sanitized)) {
            return new AiCopilotResponse(
                    "Request blocked by prompt-safety guardrail. Please ask about portfolio allocation, CAGR, concentration risk, or tax optimization.",
                    List.of("Try: 'How can I reduce my concentration risk?'", "Try: 'Am I maximizing Section 80C tax savings?'"),
                    "guardrail-blocked",
                    0,
                    true
            );
        }

        AnalyticsResponse analytics = analyticsService.getPortfolioAnalytics(userEmail);
        NetWorthResponse netWorth = portfolioService.getNetWorth(userEmail);
        String compactContext = buildCompactContext(analytics, netWorth);
        int estTokens = Math.max(1, (compactContext.length() + sanitized.length() + 3) / 4);

        String cacheKey = userEmail + "|" + compactContext.hashCode() + "|" + sanitized.toLowerCase(Locale.ROOT);
        AiCopilotResponse cached = cache.getIfPresent(cacheKey);
        if (cached != null) {
            return new AiCopilotResponse(cached.summary(), cached.recommendations(), "cached", 0, false);
        }

        AiCopilotResponse result = (apiKey != null && !apiKey.isBlank())
                ? callExternalLlmWithFallback(compactContext, sanitized, analytics, netWorth, estTokens)
                : buildDeterministicInsight(sanitized, analytics, netWorth, estTokens);

        cache.put(cacheKey, result);
        return result;
    }

    String buildCompactContext(AnalyticsResponse analytics, NetWorthResponse netWorth) {
        StringBuilder sb = new StringBuilder();
        sb.append("NET_WORTH=").append(netWorth.currentValue())
          .append(";PNL=").append(netWorth.totalProfitLoss())
          .append(";RETURN_PCT=").append(netWorth.returnPercent()).append("%;");
        sb.append("ALLOCATION:");
        analytics.concentrationRisk().forEach((k, v) -> sb.append(k).append('=').append(v).append("%;"));
        sb.append("TOP_CAGR:");
        analytics.cagrPerAsset().entrySet().stream()
                .sorted(Map.Entry.<String, BigDecimal>comparingByValue().reversed())
                .limit(5)
                .forEach(e -> sb.append(e.getKey()).append('=').append(e.getValue()).append("%;"));
        sb.append("80C=").append(analytics.section80cInvested())
          .append(";80CCD=").append(analytics.section80ccdInvested());
        return sb.toString();
    }

    @SuppressWarnings("unchecked")
    private AiCopilotResponse callExternalLlmWithFallback(
            String context, String question, AnalyticsResponse analytics, NetWorthResponse netWorth, int estTokens) {
        try {
            Map<String, Object> body = Map.of(
                    "model", model,
                    "temperature", 0.2,
                    "max_tokens", 300,
                    "messages", List.of(
                            Map.of("role", "system", "content",
                                    "You are Fincz-Track AI Portfolio Copilot. Be concise, practical, and only cite numbers from the provided context. Give a short summary followed by 2-3 bullet recommendations."),
                            Map.of("role", "user", "content", "Portfolio Context: " + context + "\nQuestion: " + question)
                    )
            );
            Map<String, Object> res = restClient.post()
                    .uri(endpoint)
                    .header("Authorization", "Bearer " + apiKey)
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(body)
                    .retrieve()
                    .body(Map.class);

            if (res != null && res.get("choices") instanceof List<?> choices && !choices.isEmpty()) {
                if (choices.get(0) instanceof Map<?, ?> first
                        && first.get("message") instanceof Map<?, ?> msg
                        && msg.get("content") instanceof String content) {
                    List<String> recs = extractBullets(content);
                    return new AiCopilotResponse(content.trim(), recs, "llm:" + model, estTokens, false);
                }
            }
        } catch (Exception e) {
            log.warn("LLM provider call failed, using deterministic fallback: {}", e.getMessage());
        }
        return buildDeterministicInsight(question, analytics, netWorth, estTokens);
    }

    private AiCopilotResponse buildDeterministicInsight(
            String question, AnalyticsResponse analytics, NetWorthResponse netWorth, int estTokens) {
        if (netWorth.holdingsCount() == 0) {
            return new AiCopilotResponse(
                    "Your portfolio currently has no holdings. Add an investment or import a broker CSV to unlock AI risk and tax insights.",
                    List.of("Use 'Import Data' to auto-parse a CSV statement", "Add at least 2 asset classes (e.g., Stocks + Mutual Funds) for diversification analysis"),
                    "deterministic-fallback",
                    estTokens,
                    false
            );
        }

        List<String> recs = new ArrayList<>();
        StringBuilder summary = new StringBuilder();
        summary.append(String.format("Your portfolio (%d holdings) is currently worth ₹%s with a net return of %s%%. ",
                netWorth.holdingsCount(), netWorth.currentValue(), netWorth.returnPercent()));

        analytics.concentrationRisk().forEach((type, pct) -> {
            if (pct.compareTo(HIGH_CONCENTRATION) > 0) {
                summary.append(String.format("Concentration alert: %s accounts for %s%% of your portfolio. ", type, pct));
                recs.add("Rebalance " + type + " exposure below 50% by allocating new SIPs into Mutual Funds or Bonds.");
            }
        });

        if (analytics.section80cInvested().compareTo(new BigDecimal("150000")) < 0) {
            BigDecimal gap = new BigDecimal("150000").subtract(analytics.section80cInvested());
            recs.add("Tax opportunity: You have ₹" + gap + " remaining under Section 80C (ELSS) limit.");
        }
        if (analytics.section80ccdInvested().compareTo(new BigDecimal("50000")) < 0) {
            recs.add("Retirement tax boost: Consider NPS Tier-1 for an extra ₹50,000 deduction under Section 80CCD(1B).");
        }
        if (question.toLowerCase(Locale.ROOT).contains("cagr") || recs.isEmpty()) {
            analytics.cagrPerAsset().entrySet().stream()
                    .max(Map.Entry.comparingByValue())
                    .ifPresent(top -> recs.add("Top performer: " + top.getKey() + " leads with " + top.getValue() + "% CAGR."));
        }

        return new AiCopilotResponse(summary.toString().trim(), recs, "deterministic-fallback", estTokens, false);
    }

    private List<String> extractBullets(String content) {
        return content.lines()
                .map(String::trim)
                .filter(l -> l.startsWith("- ") || l.startsWith("* "))
                .map(l -> l.substring(2).trim())
                .limit(4)
                .toList();
    }
}
