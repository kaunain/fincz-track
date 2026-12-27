package com.fincz.track.ai.dto;

import jakarta.validation.constraints.NotBlank;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

public final class AiDtos {
    private AiDtos() {}

    public record AiCopilotRequest(
            @NotBlank(message = "Question is required") String question
    ) {}

    public record AiCopilotResponse(
            String summary,
            List<String> recommendations,
            String mode,
            int estimatedPromptTokens,
            boolean guardrailTriggered
    ) {}

    public record ParsedInvestmentRow(
            String type,
            String name,
            String symbol,
            BigDecimal units,
            BigDecimal buyPrice,
            LocalDate purchaseDate,
            double confidence
    ) {}

    public record SmartCsvParseResponse(
            List<ParsedInvestmentRow> rows,
            List<String> detectedColumns,
            String parserMode,
            List<String> warnings
    ) {}
}
