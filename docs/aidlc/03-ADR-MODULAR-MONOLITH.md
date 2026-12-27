# ADR-001: Consolidate Microservices into a Spring Modulith Modular Monolith

**Status:** Accepted  
**Date:** December 2026  

## Context
Fincz-Track originally consisted of 5 separate Spring Boot microservices (`api-gateway`, `user-service`, `portfolio-service`, `market-data-service`, `notification-service`) with mixed Spring Boot versions (`3.4.13` and `4.0.5`) and 4 separate PostgreSQL databases.

While microservices are valuable for large, independently scaling teams, they introduced unnecessary operational complexity for an open-source personal finance platform:
1. **Resource & Hosting Efficiency:** Running 5 JVMs + an API gateway + 4 databases consumed ~2+ GB RAM and prevented single-container deployment on lightweight servers or free-tier PaaS instances (512 MB RAM).
2. **Developer Onboarding & Reliability:** Starting 5 JVMs locally required multi-script orchestration (`start-all.sh`, `run-services.sh`, `manage-postgres.sh`) and caused brittle inter-service startup ordering and network-hop failures.
3. **Data Consistency Overhead:** Splitting tightly coupled domains (`user`, `portfolio`, `market`, `notification`) across 4 databases forced eventual consistency and cross-service HTTP calls where ACID transactions and in-process calls are simpler, faster, and safer.

## Decision
Consolidate all 5 services into a single **Spring Boot 4.2 + Java 26 Modular Monolith** (`backend/`) organized by strict domain packages (`user`, `portfolio`, `market`, `ai`, `notification`, `common`) with clear architectural boundaries.

## Consequences
- **Positive:**
  - Runs in **1 JVM** (~250–350 MB RAM), deploying cleanly on a single container or lightweight VM.
  - **One-command startup** via `docker compose up --build` or `./start.sh`.
  - Zero network hops between `portfolio`, `market`, and `ai` modules, eliminating partial-service failures and enabling ACID transactions.
  - Unified Spring Boot 4.2.1 + Java 26 toolchain.
- **Negative / Trade-off:**
  - Independent horizontal scaling per domain is deferred until traffic warrants extracting a module (which remains straightforward thanks to strict package boundaries).
