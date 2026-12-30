# 06 — DevSecOps, Code Quality, Git Hooks & Coverage Specification (AI-DLC)

**Status:** Approved & Implemented  
**Architecture:** Java 27 / Spring Boot 4.2.1 Modular Monolith + React 19.3 / TypeScript 7.1 + GitHub Actions CI/CD

---

## 1. Confirmed Requirements

### 1.1 Vulnerability Detection & Automated Remediation (Open-Source Wiz Equivalent)
- **SAST (CodeQL):** GitHub Actions workflow (`.github/workflows/security.yml`) running CodeQL analysis for `java-kotlin` and `javascript-typescript`, uploading SARIF results to the GitHub Security tab.
- **SCA, Container & IaC Scanning (Trivy):** Scans repository filesystem/dependencies, Dockerfiles, and `docker-compose.yml` / `render.yaml` in CI.
  - Fails CI on `CRITICAL` or `HIGH` vulnerabilities (`exit-code: '1'`, ignoring unfixed if configured only when no upstream fix exists, or strict `CRITICAL,HIGH` policy as confirmed).
  - Uploads SARIF reports to the GitHub Security tab.
- **Secret Scanning (Gitleaks + Local Pre-Commit Scanner):**
  - Full repository secret scan in CI via `gitleaks/gitleaks-action`.
  - Fast built-in Node.js staged-file secret scanner (`scripts/check-secrets.mjs`) executed automatically on `pre-commit` (catches AWS keys, private keys, JWT secrets, GitHub/API tokens, hardcoded passwords) without requiring external CLI installs locally.
- **Automated Vulnerability Fixes (Dependabot):**
  - `.github/dependabot.yml` configured with weekly security/version update PRs for `maven` (`/backend`), `npm` (`/frontend` and `/`), `docker` (`/backend`, `/frontend`), and `github-actions` (`/`).
- **Vulnerability Disclosure Policy:** Root `SECURITY.md` documenting supported versions, how to report vulnerabilities responsibly, and public sandbox reset behavior.
- **Local Docker Security Target:** `Makefile` target (`make security-scan`) to run Trivy filesystem/config scans locally via Docker.

### 1.2 Code Quality & Static Analysis (Hybrid SonarCloud + Local)
- **SonarCloud & Local Sonar Quality Gate:**
  - Root `sonar-project.properties` defines project key (`kaunain_fincz-track`), Java 27 (`sonar.java.source=27`), `sonar.java.libraries=backend/target/dependency/*.jar`, JaCoCo/LCOV coverage report paths, and test exclusions.
  - CI job in `.github/workflows/ci.yml` runs secretless OIDC SonarCloud analysis on `main`.
  - **Local Pre-Push Sonar Gate (`scripts/sonar-local.sh` + `scripts/check-new-coverage.mjs`):**
    - `npm run sonar:local` (also `make sonar-local`) runs secret scan, frontend `lint`/`typecheck`/`test:coverage`, backend `spotless:check`/`checkstyle:check`/`test`, and enforces **>= 80% New-Code Coverage** against `origin/main` before pushing.
    - `npm run sonar:server` (also `make sonar-server`) starts a local `sonarqube:community` container via `docker-compose.sonar.yml` (`http://localhost:9000`) and runs `sonarsource/sonar-scanner-cli` when `SONAR_LOCAL_TOKEN` is provided.
- **Backend Static Analysis & Formatting (`backend/pom.xml`):**
  - **Spotless (`spotless-maven-plugin`):** Enforces consistent Java formatting (`spotless:check` in CI/hooks, `spotless:apply` to auto-format).
  - **Checkstyle (`maven-checkstyle-plugin`):** Enforces clean Java conventions (unused imports, whitespace, braces, switch defaults, complexity guards) with `backend/checkstyle.xml`.
  - Deep Java 27 bytecode/SAST analysis is handled by **CodeQL** and **SonarCloud** in CI.
- **Frontend Linting & Formatting (`frontend/`):**
  - **Oxlint (`.oxlintrc.json`):** Fast TypeScript 7 + React Hooks linting (`oxlint src`).
  - **Prettier (`.prettierrc`):** Consistent formatting across `.ts`, `.tsx`, `.css`, `.json`.
  - All existing lint and formatting issues in `frontend/src` and `backend/src` are fixed so enforcement starts with zero errors.

### 1.3 Git Hooks (`husky` + `lint-staged`)
- **Root Workspace Tooling (`package.json`):** Installs `husky` and `lint-staged` at the repository root (`.husky/`).
- **`pre-commit` (Fast, staged-only):**
  1. Run `node scripts/check-secrets.mjs` on staged files to block accidental secret commits.
  2. Run `npx lint-staged`:
     - `frontend/src/**/*.{ts,tsx}` → `oxlint --fix` + `prettier --write`
     - `frontend/src/**/*.{css,json}` → `prettier --write`
     - `backend/src/**/*.java` → `./mvnw -f backend/pom.xml spotless:check`
- **`pre-push` (Verification gate before pushing):**
  1. **Frontend:** `npm --prefix frontend run lint`, `npm --prefix frontend run typecheck`, `npm --prefix frontend run test:coverage`, and `npm --prefix frontend run build`.
  2. **Backend:** `cd backend && ./mvnw spotless:check verify` (runs unit/integration tests, Checkstyle, and JaCoCo coverage check).

### 1.4 Code Coverage & CI Completeness
- **Backend Coverage (JaCoCo):**
  - Configured in `backend/pom.xml` (`jacoco-maven-plugin`) to generate XML + HTML reports and enforce a **minimum 60% instruction/line coverage threshold** on `verify`.
  - Additional JUnit 5 unit/integration tests added as needed so backend coverage comfortably exceeds 60%.
- **Frontend Coverage (Vitest + React Testing Library):**
  - Configured in `frontend/package.json` & `frontend/vite.config.ts` using `vitest`, `@testing-library/react`, `@testing-library/jest-dom`, `jsdom`, and `@vitest/coverage-v8`.
  - Enforces a **minimum 60% coverage threshold** (`lines`, `statements`, `functions`, `branches` as configured in `vitest` coverage thresholds) and outputs `lcov.info` for SonarCloud.
  - Starter unit/component test suite added for core utilities (`api.ts`, `format.ts`, `auth.tsx`, key components/pages) so the 60% gate passes cleanly.
- **CI Workflow Triggers (`.github/workflows/ci.yml`):**
  - Updated to trigger on `push` and `pull_request` for `dev` and `main`.
  - Runs Backend (`spotless:check`, `checkstyle:check`, `spotbugs:check`, `verify` with JaCoCo) and Frontend (`lint`, `typecheck`, `test:coverage`, `build`), plus conditional SonarCloud scan.

---

## 2. Planned File Changes

| Area | Files to Create / Update |
| :--- | :--- |
| **Security & CI** | `.github/workflows/security.yml`, `.github/workflows/ci.yml`, `.github/dependabot.yml`, `SECURITY.md`, `sonar-project.properties`, `Makefile` |
| **Git Hooks** | `package.json` (root), `.husky/pre-commit`, `.husky/pre-push`, `scripts/check-secrets.mjs` |
| **Backend Quality & Coverage** | `backend/pom.xml`, `backend/checkstyle.xml`, additional JUnit tests under `backend/src/test/java/` |
| **Frontend Quality & Coverage** | `frontend/package.json`, `frontend/eslint.config.js`, `frontend/.prettierrc`, `frontend/vite.config.ts`, `frontend/src/test/setup.ts`, starter Vitest tests under `frontend/src/` |

---

## 3. Verification Checklist (Before Marking Done)
1. `cd backend && JAVA_HOME="$HOME/pack/jdk-27" ./mvnw spotless:check verify` passes (all JUnit tests, Checkstyle, SpotBugs, and >=60% JaCoCo gate).
2. `cd frontend && npm run lint && npm run typecheck && npm run test:coverage && npm run build` passes (zero lint/type errors, >=60% Vitest coverage gate, clean production build).
3. `node scripts/check-secrets.mjs` executes cleanly on repository files and `.husky/pre-commit` & `.husky/pre-push` are executable and verified.
4. No broken imports, hardcoded secrets, or regressions in Demo Mode (`demo@fincz.com`).
