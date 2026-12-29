# System Architecture & High-Level Design (HLD)

## 1. Architectural Overview
Fincz-Track follows a **Modular Monolith** architecture built on **Java 27**, **Spring Boot 4**, and **Spring Modulith**, paired with a **React 19 + TypeScript + Vite + Tailwind CSS v4** frontend.

```mermaid
flowchart LR
    User["User Browser"] -->|HTTPS| FE["React 19 + TS Frontend (Vercel / Vite)"]
    FE -->|REST + JWT (/api/*)| BE["Spring Boot 4 Modular Monolith (Render / Fly.io)"]
    
    subgraph BE ["Fincz-Track Backend (Java 27)"]
        direction TB
        Auth["user module (JWT + TOTP 2FA + Demo Seeder)"]
        Port["portfolio module (Holdings + CAGR + Projections)"]
        Market["market module (Caffeine Cache + Price Sync)"]
        Notif["notification module (Alerts + Tax Reminders)"]
        AI["ai module (Copilot + Smart CSV + Guardrails)"]
    end

    BE -->|JPA / JDBC| DB[("PostgreSQL 19 / H2")]
    Market -->|HTTP + Fallback| ExtMarket["Finnhub / Yahoo Finance API"]
    AI -->|REST + Fallback| LLM["Gemini / Groq / OpenAI-Compatible API"]
```

## 2. Backend Module Boundaries
All APIs are exposed under `/api` (via Spring MVC `server.servlet.context-path=/api` or controller prefix `/api`), preserving clean domain isolation:

| Module | Package | Responsibilities |
| :--- | :--- | :--- |
| `user` | `com.fincz.track.user` | Signup, Login, Demo Login, JWT issuance/validation, TOTP MFA, User Profile |
| `portfolio` | `com.fincz.track.portfolio` | Investment CRUD, CSV import/export, Net Worth, CAGR, Concentration Risk, Projections |
| `market` | `com.fincz.track.market` | Price lookup, Caffeine caching, 30-day history, external API + deterministic fallback |
| `ai` | `com.fincz.track.ai` | AI Portfolio Copilot, Smart CSV column mapper, PII/injection guardrails, LLM + deterministic fallback |
| `notification` | `com.fincz.track.notification` | In-app/email alerts, scheduled tax & portfolio checks |
| `common` | `com.fincz.track.common` | Global exception handling, OpenAPI config, Security & CORS config, Demo data seeder |

## 3. AI-Native Request Flow
1. User asks a question in the **AI Portfolio Copilot** (or uploads a CSV to **Smart Import**).
2. `AiGuardrailService` strips any email/PII patterns and blocks prompt-injection attempts.
3. `PortfolioAnalyticsService` generates a compact, token-optimized summary (`ALLOCATION:...;TOP_CAGR:...`).
4. `AiCopilotService` checks Caffeine/in-memory cache. On cache miss:
   - If `FINCZ_AI_API_KEY` is configured, calls Gemini / Groq / OpenAI-compatible chat completions endpoint.
   - Otherwise (or on upstream timeout/error), executes the **deterministic financial rule engine** so the user always receives accurate, grounded insights.
