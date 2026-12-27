package com.fincz.track.ai.service;

import org.springframework.stereotype.Service;

import java.util.regex.Pattern;

@Service
public class AiGuardrailService {

    private static final Pattern EMAIL_PATTERN =
            Pattern.compile("[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\\.[A-Za-z]{2,}");
    private static final Pattern PHONE_PATTERN =
            Pattern.compile("\\b(\\+?\\d{1,3}[-.\\s]?)?\\d{10}\\b");
    private static final Pattern INJECTION_PATTERN =
            Pattern.compile("(?i)(ignore\\s+previous\\s+instructions|system\\s+prompt|reveal\\s+secrets|bypass\\s+guardrails|jailbreak)");

    public String sanitize(String rawInput) {
        if (rawInput == null) {
            return "";
        }
        String redacted = EMAIL_PATTERN.matcher(rawInput).replaceAll("[REDACTED_EMAIL]");
        redacted = PHONE_PATTERN.matcher(redacted).replaceAll("[REDACTED_PHONE]");
        return redacted.trim();
    }

    public boolean isPromptInjection(String sanitizedInput) {
        return INJECTION_PATTERN.matcher(sanitizedInput).find();
    }
}
