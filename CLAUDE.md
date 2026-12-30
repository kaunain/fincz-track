# CLAUDE.md — AI Coding Assistant Guide for Fincz-Track

This repository follows **AI-DLC (AI-Driven Development Lifecycle)**. Read `docs/aidlc/` before making architectural changes.

## Project Structure
- `backend/` — Java 27 + Spring Boot 4 Modular Monolith (`user`, `portfolio`, `market`, `ai`, `notification`, `common`)
- `frontend/` — React 19 + TypeScript + Vite + Tailwind CSS v4
- `docs/aidlc/` — PRD, HLD Architecture, and ADRs
- `docker-compose.yml`, `Makefile`, `start.sh` — One-command local development

## Key Commands
- **Run everything (Docker):** `docker compose up --build` (or `make up`)
- **Run locally (no Docker DB needed, uses H2 or local Postgres):** `./start.sh`
- **Backend tests:** `cd backend && ./mvnw test` (or `mvn test`)
- **Frontend typecheck & build:** `cd frontend && npm run typecheck && npm run build`
- **Local Sonar Quality Gate (before push):** `npm run sonar:local` (or `npm run sonar:server` for local SonarQube Docker UI)

## Engineering Rules
1. Keep module boundaries strict (`user`, `portfolio`, `market`, `ai`, `notification` should communicate via service interfaces/DTOs, not cross-module repository access).
2. Never send raw PII (emails, phone numbers, raw transaction tables) to external LLM APIs—always use `AiGuardrailService` and compact aggregated context.
3. Every external dependency (LLM APIs, Market Data APIs) must have a deterministic fallback so the app works offline and in zero-config live demos.
4. Keep `docs/aidlc/` updated when adding new endpoints or modules.
