# Free-Tier Deployment Guide (Frontend + Backend + PostgreSQL)

Fincz-Track is designed so you can run the entire stack—**React 19 Frontend**, **Java 27 + Spring Boot 4.2 Backend**, and **PostgreSQL 19**—on free cloud tiers with zero paid infrastructure.

---

## 1. PostgreSQL Database (Free Tier)

Choose any free managed PostgreSQL provider:
- **Neon** (`neon.tech`) — 0.5 GB storage, serverless Postgres, instant branching
- **Supabase** (`supabase.com`) — 500 MB database, connection pooler

Copy your JDBC connection details:
- `SPRING_DATASOURCE_URL`: `jdbc:postgresql://<host>:5432/<db>?sslmode=require`
- `SPRING_DATASOURCE_USERNAME`: `<db_user>`
- `SPRING_DATASOURCE_PASSWORD`: `<db_password>`

---

## 2. Backend Deployment (Free Docker Providers)

The backend ships with a production multi-stage [`backend/Dockerfile`](../backend/Dockerfile) (`Java 27`, ~250–350 MB RAM footprint).

### Option A: Render (Recommended — `render.yaml` included)
1. Push your fork/repo to GitHub.
2. In **Render Dashboard**, choose one of:
   - **New → Blueprint (Recommended):** Connect the repo root; [`render.yaml`](../render.yaml) is auto-detected with `dockerContext: ./backend`, `SPRING_PROFILES_ACTIVE=prod`, and `SWAGGER_ENABLED=true`.
   - **New → Web Service (Manual):**
     - **Runtime:** `Docker`
     - **Root Directory:** `backend` (or set **Docker Build Context Directory** to `backend` — otherwise Docker fails with `"/pom.xml": not found`)
     - **Dockerfile Path:** `Dockerfile` (when Root Directory is `backend`) or `./backend/Dockerfile` (when only Docker Context is `backend`)
     - **Health Check Path:** `/api/actuator/health`
     - **Plan:** `Free`
3. Set the required environment variables (table below) and deploy.
4. *(Optional)* Verify after deploy:
   - Health: `https://<your-service>.onrender.com/api/actuator/health` → `{"status":"UP"}`
   - Swagger UI (when `SWAGGER_ENABLED=true`): `https://<your-service>.onrender.com/api/swagger-ui/index.html`

### Option B: Koyeb (Free Docker Tier, No Credit Card for Starter)
1. In **Koyeb**, click **Create App → GitHub**.
2. Set **Builder:** `Dockerfile`, **Dockerfile location:** `backend/Dockerfile`, **Work directory:** `backend`.
3. Expose port `8080`, set health check path `/api/actuator/health`, and add the environment variables below.

### Option C: Fly.io
```bash
cd backend
fly launch --dockerfile Dockerfile --no-deploy
fly secrets set SPRING_DATASOURCE_URL="jdbc:postgresql://..." SPRING_DATASOURCE_USERNAME="..." SPRING_DATASOURCE_PASSWORD="..." FINCZ_JWT_SECRET="$(openssl rand -base64 32)" FINCZ_CORS_ORIGINS="https://your-site.pages.dev"
fly deploy
```

### Backend Environment Variables

| Variable | Required | Example / Default | Notes |
| :--- | :--- | :--- | :--- |
| `PORT` | Yes | `8080` | HTTP port (Render sets `10000` automatically) |
| `SPRING_PROFILES_ACTIVE` | Yes (`prod`) | `prod` | Activates `application-prod.yml` (fail-fast JWT, safe CORS, `auto-reset=false`) |
| `SPRING_DATASOURCE_URL` | Yes (`prod`) | `jdbc:postgresql://...` | From Neon / Supabase (falls back to in-memory H2 if unset) |
| `SPRING_DATASOURCE_USERNAME` | Yes (`prod`) | `neondb_owner` | DB user |
| `SPRING_DATASOURCE_PASSWORD` | Yes (`prod`) | `***` | DB password |
| `SPRING_DATASOURCE_DRIVER` | Yes (`prod`) | `org.postgresql.Driver` | PostgreSQL driver |
| `FINCZ_JWT_SECRET` | Yes (`prod`) | 32+ char random string | Required in `prod` (`>= 32` bytes; startup fails fast if shorter/empty) |
| `FINCZ_CORS_ORIGINS` | Yes | `https://track.fincz.com,https://*.fincz.com` | Explicit comma-separated frontend origins (avoid broad `*.pages.dev` wildcards in `prod`) |
| `SWAGGER_ENABLED` | No | `false` (`true` in `render.yaml`) | Controls `/api/swagger-ui/index.html` & `/api/v3/api-docs` in `prod` |
| `FORWARD_HEADERS_STRATEGY` | No | `framework` | Resolves trusted proxy `X-Forwarded-*` headers for `RateLimitFilter` |
| `FINCZ_DEMO_AUTO_RESET` | No | `false` (`prod`) / `true` (`dev`) | Resets all data & re-seeds `demo@fincz.com` at midnight (`0 0 0 * * *`). Keep `false` for real users |
| `FINCZ_AI_API_KEY` | No | `gsk_...` | Optional Groq / Gemini / OpenAI key (falls back to deterministic AI if empty) |
| `FINCZ_FINNHUB_API_KEY` | No | `...` | Optional live market quotes (falls back to cached reference prices if empty) |

> **Tip (Free Tier Cold Starts):** Free Render instances sleep after 15 minutes of inactivity (~30s wake-up). You can optionally ping `https://<your-backend>.onrender.com/api/actuator/health` every 14 minutes with a free monitor like UptimeRobot.

---

## 3. Frontend Deployment (Free Static Hosting)

### Option A: Cloudflare Pages (Recommended)
1. In **Cloudflare Dashboard → Workers & Pages → Create → Pages → Connect to Git**.
2. Configure build settings:
   - **Root directory:** `frontend`
   - **Build command:** `npm run build`
   - **Build output directory:** `dist`
3. Add environment variable:
   - `VITE_API_BASE_URL` = `https://<your-backend-url>/api`
4. SPA routing (`/* /index.html 200`) is already configured via [`frontend/public/_redirects`](../frontend/public/_redirects).
5. Add your `https://<project>.pages.dev` URL to `FINCZ_CORS_ORIGINS` on the backend.

### Option B: GitHub Pages
1. If deploying to `https://<username>.github.io/<repo>/`, pass `--base=/<repo>/` during build:
   ```bash
   cd frontend
   VITE_API_BASE_URL="https://<your-backend-url>/api" npm run build -- --base=/fincz-track/
   cp dist/index.html dist/404.html
   ```
   *(Copying `index.html` to `404.html` ensures client-side React Router paths work on GitHub Pages.)*
2. Publish `frontend/dist` via GitHub Actions (`actions/deploy-pages@v4`) or `gh-pages`.
3. Add `https://<username>.github.io` to `FINCZ_CORS_ORIGINS` on the backend.

---

## 4. Public Sandbox Abuse & Privacy Safeguards
- **Automated 24-Hour Reset:** In `prod` (`application-prod.yml`), `FINCZ_DEMO_AUTO_RESET` defaults to `false` so real user accounts are never wiped. Set `FINCZ_DEMO_AUTO_RESET=true` only for public ephemeral sandboxes to reset tables (`notifications`, `investments`, `users`) and restore `demo@fincz.com` daily at `00:00` (`0 0 0 * * *`).
- **Public PII Warning Banner:** The frontend displays a persistent top warning banner advising visitors not to enter real financial credentials, passwords, or sensitive PII.
- **AI Privacy Guardrails:** The `ai` module redacts emails/PII and blocks prompt-injection patterns before calling any external LLM.
