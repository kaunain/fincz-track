# AI-DLC Spec 07: Smart Investment UX, Autocomplete & Editing

**Status:** Approved  
**Architecture:** Java 27 / Spring Boot 4.2.1 Modular Monolith + React 19.3 / TypeScript 7.1  

---

## 1. Goals
1. Eliminate duplicate entry of **Ticker / Symbol** and **Asset Name** in Add Investment via a unified smart search box with **3-character autocomplete**.
2. Enable **editing existing investments** directly from the Dashboard via an accessible Edit Modal (`PUT /api/portfolio/{id}`).
3. Add modern portfolio app ergonomics:
   - Live Investment Calculator preview (Total Cost, Current Value, Unrealized P&L) + 1-click **Use Live Price**
   - Popular Indian Assets quick-pick chips & integrated **CSV Import** tab
   - Dashboard holdings **Search**, **Asset Type Filter**, and **Sorting**
   - Optional **Broker** & **Notes** metadata per holding (works in 1-click Demo Mode)

---

## 2. Backend Design (`backend/`)

### 2.1 Market Search (`GET /api/market/search?q=...`)
- **DTO (`MarketDtos.AssetSearchResult`):** `symbol`, `name`, `type`, `source`
- **Behavior (`MarketDataService.searchAssets`):**
  - Requires `q` trimmed length `>= 3` (returns empty list otherwise).
  - Searches the built-in curated Indian Stocks / MF / ELSS / ETF / NPS registry first (case-insensitive substring match on `symbol` or `name`) — instant and 100% functional in offline/Demo Mode.
  - Optionally enriches with live `api.mfapi.in/mf/search?q=...` results (short timeout, graceful fallback on failure/timeout).
  - Deduplicates by uppercase `symbol` and caps at `10` results.

### 2.2 Investment Metadata (`broker`, `notes`)
- **`Investment` entity:**
  - `broker` (`String`, nullable, max 60 chars)
  - `notes` (`String`, nullable, max 250 chars)
- **`PortfolioDtos`:**
  - `AddInvestmentRequest`: optional `@Size(max = 60) String broker`, `@Size(max = 250) String notes`
  - `PortfolioResponse`: includes `broker` and `notes`
- **`PortfolioService.updateInvestment`:**
  - Updates `type`, `name`, `symbol`, `units`, `buyPrice`, `purchaseDate`, `broker`, `notes`, and optional `currentPrice`.
- **`DemoDataSeeder`:**
  - Populates realistic Indian broker labels (`Zerodha`, `Groww`, `Coin`, `Kuvera`) on seeded demo holdings.

---

## 3. Frontend Design (`frontend/`)

- **`AddInvestment.tsx`:**
  - Unified **"Search Stock, MF, ETF or Symbol"** input (debounced 250ms, triggers at 3+ chars) with keyboard/click dropdown selection and **"Use custom asset"** fallback + collapsible Symbol/Name editor.
  - **Popular Indian Assets** quick-pick chips + **1-click "Use Live Price"** button.
  - **Live Investment Preview** card showing Total Cost, Current Value, and Unrealized P&L.
  - **CSV Import** tab using `aiAPI.parseCsv` + `portfolioAPI.bulkAdd`.
- **`EditInvestmentModal.tsx`:**
  - Accessible modal (`role="dialog"`, native `<button>` backdrop, `htmlFor`/`id` labels) supporting editing Units, Buy Price, Purchase Date, Asset Type, optional Current Price, Broker, and Notes with live P&L preview.
- **`Dashboard.tsx`:**
  - Holdings Search input, Asset Type filter chips, and Sort selector (`Current Value`, `P&L`, `Return %`, `Name`).
  - Edit button per holding row + subtle Broker badge & Notes indicator.

---

## 4. Verification Criteria
1. `cd backend && ./mvnw spotless:check checkstyle:check test` passes (requires JDK 27 on `JAVA_HOME`/`PATH`).
2. `cd frontend && npm run lint && npm run typecheck && npm run test:coverage && npm run build` passes with 0 errors.
3. All features work in 1-click Demo Mode (`demo@fincz.com`) without external API keys.
