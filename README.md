# Fincz-Track — AI-Native Portfolio & Market Intelligence

> Open-source, AI-native **Java 27 + Spring Boot 4.2 Modular Monolith** and **React 19 + TypeScript + Tailwind CSS v4** platform for multi-asset portfolio tracking, tax optimization, and financial intelligence.

Built by **[Kaunain Ahmad](https://kaunain.fincz.com/)** following **AI-DLC (AI-Driven Development Lifecycle)**.

---

## Why Fincz-Track?
Retail investors juggle stocks, mutual funds, ELSS, and retirement accounts (NPS) across fragmented broker CSVs. Fincz-Track unifies holdings into one intelligent workspace with:

- **1-Click Live Demo:** Instant pre-seeded portfolio (`demo@fincz.com`) on the login screen—no sign-up or API keys required.
- **AI Portfolio Copilot:** Natural-language risk, concentration, CAGR, and Section 80C/80CCD tax insights with **PII redaction**, **prompt-injection guardrails**, token-optimized context, and a deterministic fallback engine.
- **Smart CSV Statement Parser:** Auto-maps arbitrary broker CSV columns (`Ticker`/`Symbol`, `Qty`/`Units`, `Avg Price`) and infers asset categories with confidence scores.
- **Real-Time Market & Analytics Engine:** Caffeine-cached market data (Finnhub + automatic reference fallback), asset CAGR, concentration risk, and SIP wealth projection calculator.
- **Enterprise Security:** Stateless JWT authentication, BCrypt password hashing, and **TOTP 2FA** with QR setup & recovery codes.

---

## Architecture (Modular Monolith)

```mermaid
flowchart LR
    FE["React 19 + TypeScript + Tailwind v4"] -->|/api/*| BE["Spring Boot 4 Modular Monolith (Java 27)"]
    subgraph BE
        U["user (JWT + TOTP 2FA)"]
        P["portfolio (Holdings + CAGR + Projections)"]
        M["market (Caffeine Cache + Price Fallback)"]
        A["ai (Copilot + Smart CSV + Guardrails)"]
        N["notification (Alerts + Tax Reminders)"]
    end
    BE --> DB[("PostgreSQL 19 / H2")]
```

Read the full AI-DLC specifications in [`docs/aidlc/`](docs/aidlc/01-PRD.md):
- [01-PRD.md](docs/aidlc/01-PRD.md) — Product Requirements
- [02-ARCHITECTURE.md](docs/aidlc/02-ARCHITECTURE.md) — High-Level Design
- [03-ADR-MODULAR-MONOLITH.md](docs/aidlc/03-ADR-MODULAR-MONOLITH.md) — Why Modular Monolith (Microservices → Monolith)
- [04-ADR-AI-NATIVE-ARCHITECTURE.md](docs/aidlc/04-ADR-AI-NATIVE-ARCHITECTURE.md) — AI Guardrails & Fallback

---

## Why Modular Monolith (Migrated from Microservices)

Fincz-Track originally ran as **5 separate Spring Boot microservices** (`api-gateway`, `user-service`, `portfolio-service`, `market-data-service`, `notification-service`) backed by **4 separate PostgreSQL databases**. We intentionally consolidated them into a **Spring Boot Modular Monolith** for clear engineering and operational reasons:

| Dimension | Former Microservices (5 Services) | Current Modular Monolith (1 Service) |
| :--- | :--- | :--- |
| **Memory & Cloud Footprint** | 5 JVMs (~2+ GB RAM), impossible on free/low-cost single-node tiers | **1 JVM (~250–350 MB RAM)**, runs cleanly on a single container |
| **Inter-Module Communication** | HTTP/REST hops, serialization overhead, partial-failure modes | **In-process method calls**, zero network latency, strong compile-time contracts |
| **Data Consistency** | 4 separate DBs requiring eventual consistency or Saga patterns | **Single PostgreSQL 19 schema** with native ACID transactions |
| **Developer Experience** | Multi-script orchestration (`start-all.sh`, port/service discovery) | **One-command startup** (`docker compose up --build` or `./start.sh`) |
| **Future Scalability** | Premature operational complexity before team/traffic scale | **Strict domain packages** (`user`, `portfolio`, `market`, `ai`, `notification`) ready to extract if/when needed |

---

## One-Command Quick Start

### Option A: Docker Compose (Recommended)
```bash
docker compose up --build
```
- **App:** `http://localhost:5173`
- **API & Swagger UI:** `http://localhost:8080/api/swagger-ui.html`
- **Health Check:** `http://localhost:8080/api/actuator/health`

### Option B: Local Dev (`./start.sh`)
```bash
./start.sh
```
Auto-detects `~/pack/jdk-27` (or falls back to Docker if Java is unavailable) and runs the backend on `:8080` (H2 in-memory DB by default) + frontend on `:5173`.

---

## Free-Tier Cloud Deployment
See the step-by-step **[Free-Tier Deployment Guide](docs/DEPLOYMENT.md)** for full instructions:
- **Frontend:** Deploy `frontend/` to **Cloudflare Pages** (`frontend/public/_redirects` included for SPA routing) or **GitHub Pages**, setting `VITE_API_BASE_URL` to your backend `/api` URL.
- **Backend + DB:** Deploy `backend/Dockerfile` to **Render** (`render.yaml` included), **Koyeb**, or **Fly.io** + free **Neon / Supabase PostgreSQL**.
- **Public Sandbox Protection:** Built-in **24-hour automated data reset** (`FINCZ_DEMO_AUTO_RESET=true`) and a persistent **Public Sandbox / No-PII warning banner** in the UI.

---

## Local Quality Gate & SonarQube Check

Run the same checks locally before `git push` (also enforced automatically by `.husky/pre-push`):

```bash
# Fast local Sonar Quality Gate (secrets + lint + typecheck + tests + >=80% new-code coverage)
npm run sonar:local

# Optional: full local SonarQube Community Edition UI + scanner via Docker (http://localhost:9000)
npm run sonar:server
```
