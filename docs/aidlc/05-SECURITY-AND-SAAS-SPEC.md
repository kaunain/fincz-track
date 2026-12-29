# 05 — Security, RBAC & SaaS Hardening Specification (AI-DLC)

**Status:** Approved & Implemented  
**Architecture:** Java 27 / Spring Boot 4.2.1 Modular Monolith + React 19.3 / TypeScript 7.1

---

## 1. Confirmed Requirements

1. **Tiered Rate Limiting (Public Sandbox Protection)**
   - **AUTH Tier** (`/auth/login`, `/auth/signup`, `/auth/demo`, `/auth/mfa/verify`): **3 requests/min** per client IP.
   - **AI Tier** (`/ai/*`): **3 requests/min** per authenticated principal + IP.
   - **GENERAL Tier** (all other protected API endpoints): **12 requests/min** per authenticated principal + IP.
   - Standard response headers: `X-RateLimit-Limit`, `X-RateLimit-Remaining`, `X-RateLimit-Policy`, and `Retry-After` on `429 Too Many Requests`.

2. **Role-Based Access Control (RBAC) & Least Privilege**
   - `ROLE_DEMO`: Assigned to `demo@fincz.com`. Full portfolio sandbox exploration, but **blocked (`403 Forbidden`)** from modifying credentials, 2FA, or recovery codes (`!hasRole('DEMO')` + service-level guard).
   - `ROLE_USER`: Assigned on `/auth/signup`. Full access to personal portfolio, AI Copilot, profile, password changes, TOTP 2FA, and personal security audit logs.
   - `ROLE_ADMIN`: Optional environment-configured admin (`FINCZ_ADMIN_EMAIL` / `FINCZ_ADMIN_PASSWORD`). Grants access to `/admin/**` and `/actuator/**` (beyond `/actuator/health`).

3. **Authentication, Session & Audit Controls**
   - **Account Lockout:** 5 consecutive failed password attempts lock the account for 15 minutes (`423 Locked`).
   - **Password Policy:** 8–128 characters, requiring uppercase, lowercase, numeric digit, and special character.
   - **JWT Token Revocation:** JWTs include a `jti` (UUID) claim. `POST /auth/logout` revokes the active token in an in-memory Caffeine revocation store until its expiry; `JwtAuthenticationFilter` rejects revoked tokens.
   - **Security Audit Log:** Persistent `security_audit_logs` table recording `LOGIN_SUCCESS`, `LOGIN_FAILED`, `ACCOUNT_LOCKED`, `DEMO_LOGIN`, `SIGNUP`, `PASSWORD_CHANGED`, `MFA_ENABLED`, `MFA_DISABLED`, `LOGOUT`, and `ADMIN_SANDBOX_RESET`.

4. **Frontend SaaS & Observability UI**
   - **Profile Security & Audit Viewer:** Displays role privilege badge, Demo Sandbox lock banner, Change Password form, TOTP 2FA setup/toggle, and recent security activity log (`GET /users/me/audit-logs`).
   - **Admin SaaS Panel (`/admin`):** Role-gated view for `ROLE_ADMIN` showing user/holding/cached-symbol counts and manual sandbox reset (`POST /admin/sandbox/reset`).
   - **Clean Logout:** Calls `POST /auth/logout` to revoke the active JWT server-side before clearing client storage.

---

## 2. Security Headers & Validation Baseline

- `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy: camera=(), microphone=(), geolocation=()`.
- CORS exposes `X-RateLimit-Limit`, `X-RateLimit-Remaining`, `X-RateLimit-Policy`, and `Retry-After`.
- File uploads validated for size & type (Avatar <= 100 KB PNG/JPEG/WebP; CSV <= 1 MB).
- CSV exports neutralize spreadsheet formula prefixes (`=`, `+`, `-`, `@`, `\t`, `\r`).
- Global exception handler logs 500s server-side without leaking internal messages to API consumers.
