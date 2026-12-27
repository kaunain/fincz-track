# Product Requirements Document (PRD): Fincz-Track

**Version:** 2.0 (AI-Native Overhaul)  
**Author:** Kaunain Ahmad  
**Last Updated:** December 2026  

---

## 1. Problem Statement
Individual retail investors often track stocks, mutual funds, ELSS, and retirement instruments (NPS/Bonds) across fragmented broker spreadsheets and statements. They lack:
1. **Unified Net Worth & Risk Visibility:** Understanding asset allocation, concentration risk, and asset-level CAGR in one place.
2. **Actionable, Plain-Language Insights:** Interpreting raw portfolio numbers into tax-saving (e.g., 80C/80CCD) and rebalancing decisions without paying for wealth advisors.
3. **Frictionless Onboarding:** Importing messy broker CSVs without manual column mapping.

## 2. Target Users & Goals
- **Primary Users:** Retail investors managing multi-asset portfolios (Stocks, Mutual Funds, ELSS, NPS, Bonds) who want unified analytics, tax insights, and effortless CSV imports.
- **Open-Source Contributors & Self-Hosters:** Developers who want a clean, one-command self-hostable personal finance platform with built-in AI guardrails and zero mandatory external API keys.

## 3. Core Features & Requirements

### 3.1 Frictionless "First 30 Seconds" Demo Mode
- **1-Click Live Demo:** Visitors on the login/landing page can click **"Try Live Demo"** to sign in as a pre-seeded investor (`demo@fincz.com`) with realistic holdings, historical prices, and ready-to-explore AI insights—no sign-up or 2FA setup required.
- **Full Auth & Security:** Standard signup/login with BCrypt password hashing, stateless JWT, and optional **TOTP 2FA** + recovery codes.

### 3.2 Portfolio & Analytics Engine
- CRUD for investments (`STOCKS`, `MUTUAL_FUNDS`, `ELSS`, `NPS`, `BONDS`).
- Real-time & cached Net Worth, unrealized P&L, asset-level CAGR, concentration risk by asset class, and future value projection calculator.
- Bulk CSV import & market registry export.

### 3.3 AI-Native Intelligence (`ai` Module)
1. **AI Portfolio Copilot:** Natural-language chat over the user's live portfolio analytics (concentration risk, CAGR, tax-saving opportunities) with:
   - **Token-optimized compact context** (aggregated metrics, zero raw PII rows sent to external LLMs).
   - **Prompt-injection & PII guardrails** (redacts emails, blocks jailbreak patterns).
   - **Resilient Provider Strategy:** Supports Gemini / Groq / OpenAI-compatible APIs via env config, with a **deterministic Demo/Mock AI fallback** so live demos never fail without an API key.
2. **Smart CSV Statement Parser:** Automatically maps arbitrary broker CSV headers (`Ticker`/`Symbol`, `Qty`/`Units`, `Avg Price`/`Buy Price`, `Asset Type`) into normalized Fincz-Track holdings with confidence & validation preview.

### 3.4 Market Data & Notifications
- Live stock price lookup via free-tier market API (Finnhub / Yahoo Finance) backed by **Caffeine cache** and automatic fallback to realistic cached/reference prices.
- Scheduled & on-demand portfolio alerts and tax-reminder notifications.

## 4. Non-Functional Requirements
- **One-Command Local Execution:** `docker compose up` or `./start.sh` / `make up`.
- **Free-Tier Cloud Deployable:** Fits within a single 512 MB RAM PaaS container (Render / Fly.io / Koyeb) + Vercel/Cloudflare Pages + Neon/Supabase PostgreSQL.
- **Observability:** Spring Boot Actuator `/actuator/health`, OpenAPI/Swagger UI (`/swagger-ui.html`), structured logging.
