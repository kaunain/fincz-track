# ADR-002: AI-Native Layer with Guardrails and Deterministic Fallback

**Status:** Accepted  
**Date:** December 2026  

## Context
Users self-hosting or trying Fincz-Track for the first time often do not want to configure personal LLM API keys right away, and free-tier LLM endpoints (Gemini, Groq) can hit rate limits. At the same time, sending raw financial transaction rows or PII to external LLMs creates privacy and cost risks.

## Decision
Implement an `ai` module with three core design principles:
1. **Token-Optimized Context:** Aggregate portfolio holdings into a compact, PII-free summary string (allocation percentages + top CAGRs) before any LLM call.
2. **Input Guardrails:** Sanitize emails/PII and reject prompt-injection attempts before calling the model or cache.
3. **Provider-Agnostic + Deterministic Fallback:** Support any OpenAI-compatible or Gemini endpoint via environment variables (`FINCZ_AI_API_KEY`, `FINCZ_AI_ENDPOINT`, `FINCZ_AI_MODEL`), and automatically fall back to a deterministic financial insight engine when no key is configured or the upstream API fails.

## Consequences
- Live demos work **100% reliably out-of-the-box** with zero API key setup.
- When an API key is provided in production, users get rich natural-language explanations while keeping token usage minimal and PII protected.
