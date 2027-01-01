# 08 — Production Security Hardening Specification (AI-DLC)

## 1. Objective
Close the P0 and P1 security gaps identified in the Go-Live Security Readiness Review so **Fincz-Track** is hardened for real-user production deployments while keeping **1-click Demo Mode (`demo@fincz.com`)** and local development (`dev`) working out of the box.

---

## 2. Scope & Requirements

### P0 — Critical / High-Impact Hardening
1. **Trusted Proxy IP Resolution (`RateLimitFilter.java`, `application.yml`):**
   - Stop trusting arbitrary client-supplied `X-Forwarded-For` headers directly in `RateLimitFilter`.
   - Use `request.getRemoteAddr()` combined with Spring Boot `server.forward-headers-strategy: ${FORWARD_HEADERS_STRATEGY:framework}` so only trusted proxy headers are resolved when configured.
2. **Production-Safe CORS & Sandbox Reset (`application.yml`, `application-prod.yml`, `render.yaml`):**
   - Keep `dev`/default profile convenient for local development, and add `application-prod.yml` (`spring.profiles.active=prod`) with:
     - Explicit `FINCZ_CORS_ORIGINS` (no `https://*.pages.dev`, `https://*.github.io`, `https://*.vercel.app` wildcards in `prod`).
     - `fincz.demo.auto-reset-enabled: ${FINCZ_DEMO_AUTO_RESET:false}` in `prod` so real user data is never wiped at midnight.
     - `springdoc.swagger-ui.enabled: ${SWAGGER_ENABLED:false}` and `springdoc.api-docs.enabled: ${SWAGGER_ENABLED:false}` in `prod`.
3. **Fail-Fast JWT Secret Validation (`JwtService.java`, `application-prod.yml`):**
   - Reject `< 32` byte secrets at startup with `IllegalStateException` instead of silently zero-padding.
   - In `prod` profile, require `FINCZ_JWT_SECRET` (do not fall back to the dev default secret).
4. **MFA Disable Re-Authentication & Verification Lockout (`AuthController.java`, `AuthService.java`, `UserDtos.java`):**
   - Require valid `currentPassword` OR valid TOTP `code` when calling `POST /auth/mfa/disable` (update frontend Settings call if needed).
   - Track failed attempts on `POST /auth/mfa/verify` and reject/lock temporarily after repeated failures.
   - Hash recovery codes using `PasswordEncoder` before storing in `user_recovery_codes` (and verify via `passwordEncoder.matches`).

### P1 — Input Bounds, Upload Inspection, Cache & Headers
5. **Input Validation & Bounds (`UserDtos.java`, `PortfolioDtos.java`, `AiDtos.java`, `PortfolioController.java`):**
   - Add `@Size` / `@Min` / `@Max` constraints to `UserUpdateRequest`, `AddInvestmentRequest` (`type`, `name`, `symbol`), `AiCopilotRequest.question` (`@Size(max = 10)`), `bulkAdd` list (`@Size(max = 10)`), and `projectFutureValue` (`years` 1..60, `monthly` >= 0).
   - Prevent `ROLE_DEMO` from mutating the shared demo user's profile/avatar (`UserController` / `UserService`), while keeping portfolio/AI demo interactions working.
6. **Avatar Magic-Byte Validation (`UserService.java`):**
   - Verify actual file magic bytes (`PNG`, `JPEG`, `WebP`) in addition to size (`<= 100 KB`) and `Content-Type`.
7. **Bounded AI Cache & CSV Row Cap (`AiCopilotService.java`, `PortfolioService.java`, `SmartCsvParserService.java`):**
   - Replace unbounded `ConcurrentHashMap` in `AiCopilotService` with a bounded Caffeine cache (`maximumSize(1_00)`, TTL `30m`).
   - Enforce a maximum row limit (e.g., `1,00` rows) in CSV import/parse services.
8. **Security Headers (`SecurityConfig.java`, `frontend/nginx.conf`):**
   - Add HSTS (`Strict-Transport-Security`) and `Content-Security-Policy` headers in `SecurityConfig` and `frontend/nginx.conf` (plus `server_tokens off;`).

---

## 3. Non-Goals (Out of Scope for This Spec)
- Switching JWT storage from `localStorage` to `HttpOnly` cookies (requires full auth flow & CSRF redesign — tracked for future milestone).
- Introducing Redis-backed distributed `TokenRevocationService` / rate limiting (single-instance Caffeine remains default until multi-replica scaling).
- Introducing Flyway/Liquibase migrations (requires baseline migration strategy for existing DBs).

---

## 4. Verification Criteria
1. **Backend:** `cd backend && JAVA_HOME="$HOME/pack/jdk-27" ./mvnw spotless:check checkstyle:check test` passes (with new JUnit 5 tests covering `X-Forwarded-For` spoofing, `< 32B` JWT secret fail-fast, `mfa/disable` re-auth, hashed recovery codes, avatar magic bytes, and DTO bounds).
2. **Frontend:** `cd frontend && npm run lint && npm run typecheck && npm run test:coverage && npm run build` passes.
3. **Local Quality Gate:** `npm run sonar:local` passes with `>= 80%` new-code coverage.
4. **Demo Mode:** 1-click Demo Mode (`demo@fincz.com`) login, dashboard, AI copilot, and add/edit/delete investment continue working without external API keys.
