# AGENTS.md — Multi-Agent & Contributor Conventions

## Overview
**Fincz-Track** is an open-source, AI-Native Portfolio & Market Intelligence platform built with Java 27 + Spring Boot 4 + React 19 + TypeScript.

## Agent Responsibilities
- **Backend Agent:** Works in `backend/`. Maintains Java 27 / Spring Boot 4 modular monolith, JPA entities, REST controllers under `/api/*`, OpenAPI annotations, and JUnit 5 tests.
- **Frontend Agent:** Works in `frontend/`. Maintains strict TypeScript (`tsconfig.json`), React 19 components, Tailwind CSS v4 styling, and API client (`src/utils/api.ts`).
- **Docs & DevOps Agent:** Maintains `docs/aidlc/`, `.github/workflows/ci.yml`, `docker-compose.yml`, `render.yaml`, `vercel.json`, and `README.md`.

## Verification Checklist Before Completing Any Task
1. `cd backend && ./mvnw spotless:check checkstyle:check test` passes (or Docker backend build passes).
2. `cd frontend && npm run lint && npm run typecheck && npm run test:coverage && npm run build` passes with zero errors.
3. `npm run sonar:local` passes (`>= 80%` new-code coverage gate via `scripts/check-new-coverage.mjs`) before pushing.
4. No unused/legacy files, hardcoded secrets, or broken relative imports remain.
5. All new features work in **1-click Demo Mode** (`demo@fincz.com`) without requiring external API keys.
