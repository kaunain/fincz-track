package com.fincz.track.ai.controller;

import com.fincz.track.ai.dto.AiDtos.AiCopilotRequest;
import com.fincz.track.ai.dto.AiDtos.AiCopilotResponse;
import com.fincz.track.ai.dto.AiDtos.SmartCsvParseResponse;
import com.fincz.track.ai.service.AiCopilotService;
import com.fincz.track.ai.service.SmartCsvParserService;
import com.fincz.track.common.exception.ApiException;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

@RestController
@RequestMapping("/ai")
@Tag(name = "AI Intelligence", description = "AI Portfolio Copilot & Smart CSV Statement Parser")
public class AiController {

    private static final long MAX_CSV_BYTES = 1 * 1024 * 1024;

    private final AiCopilotService copilotService;
    private final SmartCsvParserService csvParserService;

    public AiController(AiCopilotService copilotService, SmartCsvParserService csvParserService) {
        this.copilotService = copilotService;
        this.csvParserService = csvParserService;
    }

    @PostMapping("/copilot")
    @Operation(summary = "Ask the AI Portfolio Copilot a question about your holdings, risk, or tax savings")
    public ResponseEntity<AiCopilotResponse> askCopilot(
            @AuthenticationPrincipal String email,
            @Valid @RequestBody AiCopilotRequest request) {
        return ResponseEntity.ok(copilotService.ask(email, request.question()));
    }

    @PostMapping(value = "/parse-csv", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @Operation(summary = "Smart-parse an arbitrary broker CSV statement into normalized holdings")
    public ResponseEntity<SmartCsvParseResponse> parseCsv(@RequestParam("file") MultipartFile file) {
        if (file == null || file.isEmpty()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "CSV file is required");
        }
        if (file.getSize() > MAX_CSV_BYTES) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "CSV file exceeds 5 MB limit");
        }
        return ResponseEntity.ok(csvParserService.parse(file));
    }
}
