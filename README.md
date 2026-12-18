# Moto Tracker — AI Coding & Architecture Guide

This repository contains the **Moto Tracker** PWA and its serverless API, hosted on **Cloudflare Workers** and **Cloudflare D1**. Any AI assistant generating or modifying code for this project must follow the work arrangement, architecture, and constraints defined below.

---

## 1. AI Work Arrangement & Output Rules

1. **Always output full files.** Never provide partial snippets, diffs, or `// ... rest of code` placeholders. Every file being created or modified must be returned in full so it can be uploaded directly via the GitHub web interface.
2. **Modular monolith architecture.** Keep related domain logic grouped inside clean, single-responsibility ES modules within the same Worker (`api/src/modules/`), rather than splitting into multiple microservices or dumping all logic into one monolithic file.
3. **Direct and concise.** Deliver code immediately with minimal explanation. Only include brief notes when a dashboard action or configuration change is required.
4. **Zero-terminal / Zero-npm workflow.** The maintainer manages this project exclusively through the **GitHub Web UI** and **Cloudflare Dashboard**.
   - Do **not** require `npm install`, `package.json`, TypeScript compilation, Tailwind build steps, Vite, Webpack, or local CLI commands.
   - All code must run natively in the browser (Vanilla HTML/CSS/ES6+ JS) and in the Cloudflare Workers runtime (standard ES Modules).

---

## 2. Repository Structure

Both Cloudflare Workers deploy from this single GitHub repository using separate **Root directory** and **Build watch paths** settings in Cloudflare Workers Builds.

```text
pfy/
├── README.md
├── frontend/                   # Static Assets + API Proxy Worker (Root: /frontend, Watch: frontend/**)
│   ├── wrangler.jsonc
│   ├── src/
│   │   └── index.js            # Proxies /api to env.API or env.API_URL, serves static assets otherwise
│   └── public/
│       └── index.html          # PWA frontend (Vanilla HTML/CSS/JS)
└── api/                        # API Worker (Root: /api, Watch: api/**)
    ├── wrangler.jsonc
    └── src/
        ├── index.js            # Request router & entry point
        └── modules/
            ├── cors.js         # CORS headers & JSON response helper
            ├── schema.js       # Ensures Cost columns exist on FuelLog & MaintenanceLog
            ├── dashboard.js    # GET handler (reads all tables)
            ├── records.js      # POST handler (maintenance, fuel, config, PIN, finance_settings)
            └── finance.js      # Read-only JSON POST/OPTIONS handler for My Finances
```

---

## 3. Infrastructure, Bindings & Secrets

| Component | Cloudflare Service | Root Directory | Build Watch Path | Bindings / Secrets |
|---|---|---|---|---|
| **Frontend** (`pfy`) | Cloudflare Worker (Static Assets + Proxy) | `/frontend` | `frontend/**` | Service Binding: `env.API` (`pfy-api`), Secret fallback: `env.API_URL`, Asset binding: `env.ASSETS` |
| **Backend API** (`pfy-api`) | Cloudflare Worker | `/api` | `api/**` | D1 Binding: `env.DB` |
| **Database** | Cloudflare D1 (SQLite) | — | — | Bound as `DB` on `pfy-api` |

### Deployment & Configuration Constraints
- Both `frontend/wrangler.jsonc` and `api/wrangler.jsonc` **must keep `"keep_vars": true`** so deployments never wipe dashboard-managed variables.
- Never hardcode the API Worker URL or secrets inside `frontend/public/index.html` or `wrangler.jsonc`. The frontend always calls `/api`, and `frontend/src/index.js` proxies requests to `env.API` (or `env.API_URL`).
- `api/wrangler.jsonc` must retain the `d1_databases` binding for `DB` because `"keep_vars": true` does not preserve D1 bindings on deploy.
- Build command is always **empty**; deploy command is `npx wrangler deploy` (executed automatically by Cloudflare CI).

---

## 4. Database Schema (Cloudflare D1)

All queries use parameterized `env.DB.prepare(...).bind(...)` statements. Never concatenate user input into SQL strings.

```sql
CREATE TABLE MaintenanceLog (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  Date TEXT,
  Component TEXT,
  Action TEXT,
  Remarks TEXT,
  Odometer INTEGER,
  Cost REAL
);

CREATE TABLE FuelLog (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  Date TEXT,
  Odometer INTEGER,
  Liters REAL,
  IsFullTank BOOLEAN,
  Cost REAL
);

CREATE TABLE Config (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  Component TEXT,
  KM_Interval INTEGER,
  Months_Interval INTEGER
);

CREATE TABLE InstantLog (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  Date TEXT,
  Km REAL,
  Rate REAL,   -- fuel cost per km when logged
  Cost REAL,   -- Km * Rate
  Remarks TEXT,
  Alloc TEXT   -- JSON [[fuelId, amount], ...] locked at logging time
);

CREATE TABLE Settings (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  Setting TEXT,
  Value TEXT
);
```

### Data Conventions
- **Timestamps:** Generated server-side in `Asia/Manila` timezone (`MM/dd/yyyy HH:mm:ss`).
- **Ordering:** `GET` queries return `MaintenanceLog` and `FuelLog` ordered by `id DESC` (index `0` is always the **newest** record; higher indices are older records).
- **Booleans:** SQLite stores `IsFullTank` as `1` or `0`. Frontend checks must handle `1`, `"1"`, and `true`.
- **Finance Config:** Stored as JSON in `Settings` under `Setting = 'FINANCE_CONFIG'` with:
  - `fuel` & `maintenance`: `{ main_group, sub_group_1..sub_group_5, regularity, necessity, exclude }`
  - `components`: per-component map `{ [componentName]: { main_group, sub_group_1..sub_group_5, regularity, necessity } }` where blank fields inherit from `maintenance` defaults (setting a deeper sub-group such as `sub_group_3` preserves default `sub_group_1..2`; setting `sub_group_1` replaces the sub-group chain cleanly).
  - Built-in group defaults:
    - Fuel: `Personal` → `["Transportation", "Gas"]`
    - Maintenance: `Personal` → `["Transportation", "Click 150i - PFY"]`

---

## 5. Application Logic & Domain Rules

### Backend (`api/`)
- **CORS:** Every response (including `OPTIONS` preflight with status `204` and error responses) must include CORS headers.
- **Moto Tracker POST (`/` with form-encoded body):** Requests arrive as `FormData` / `application/x-www-form-urlencoded` with a `type` field (`maintenance`, `fuel`, `config_add`, `config_edit`, `change_pin`, `finance_settings`, `switch_profile`, `instant`).
- **My Finances POST (`/` with `Content-Type: application/json`, or `/finance`):** Strictly read-only, tokenless. Answers `OPTIONS` with `204`, verifies `POST` JSON `action === "ProfessionalFinanceDashboard"`, and returns only `FuelLog` and `MaintenanceLog` rows where `Cost > 0` (max 5,000 rows), with resolved `main_group`, `sub_groups` (up to 5 levels, or `sub_group` if 1), `notes` (from `MaintenanceLog.Remarks` when non-empty), and `regularity`/`necessity` (per-component overrides take precedence over maintenance defaults). Also returns every `InstantLog` row as an expense with `project_name: "Instant"`, `main_group: "Instant"`, `sub_groups: ["Transportation", "Gas"]` (amount = km × cost/km stored at logging time) and deducts the same amount from the newest fuel purchases with remaining cost. That allocation (`InstantLog.Alloc`, JSON `[[fuelId, amount], ...]`) is locked in when the trip is logged, so later fuel-ups or trips never change earlier deductions; total fuel spend is unchanged. Fuel/maintenance rows never send `project_name`.
- **New Features:** Add new domain handlers as dedicated files inside `api/src/modules/` and wire them through `api/src/index.js`.

### Frontend (`frontend/`)
- **API Target:** `frontend/public/index.html` calls relative `/api`. `frontend/src/index.js` proxies `/api` to `env.API` (or `env.API_URL`).
- **Authentication:** PIN is validated against `Settings` (`Setting = 'PIN'`) and cached in `localStorage` under `motoAppSavedPin` for **7 days**. Hide PIN inputs automatically when a valid cached PIN exists.
- **Fuel Math (Newest-First Array):**
  - Identify full-tank indices where `Odometer` is numeric and `IsFullTank` is truthy.
  - Compute **Avg KM/L** across the last **3 full tanks** (fallback to **2** if fewer than 3 exist):
    - `latestIdx = fullTanks[0]` (lowest index / newest)
    - `oldestIdx = fullTanks.length >= 3 ? fullTanks[2] : fullTanks[1]` (higher index / older)
    - Sum `Liters` for indices `k = latestIdx` up to `k < oldestIdx`.
    - `avg = (Odometer[latestIdx] - Odometer[oldestIdx]) / totalLiters`.
  - Compute **Est. Range** using tank capacity `5.5L` plus any booster liters added after `latestIdx` (`j = 0` to `j < latestIdx`): `Math.round((5.5 + boosterLiters) * avg - 4)`.
- **Component Status Thresholds:**
  - `>= 100%`: Overdue (`#b91c1c`)
  - `>= 90%`: Near Due (`#ef4444`)
  - `>= 70%`: Warning (`#f59e0b`)
  - `< 70%`: Good (`#10b981`)
  - Action `"Not Working"`: Overrides card badge to **For Replacement** (`#ea580c`).

---

## 6. Checklist Before Submitting Code Changes

- [ ] Every modified or new file is provided in full.
- [ ] No npm packages, build tools, or terminal commands introduced.
- [ ] `"keep_vars": true` is present in both `wrangler.jsonc` files.
- [ ] No API URLs or secrets exposed in `frontend/public/`.
- [ ] New API logic is placed in `api/src/modules/` and imported in `api/src/index.js`.
- [ ] CORS headers are preserved on all API responses (including error paths).
- [ ] The My Finances JSON POST endpoint remains strictly read-only.
- [ ] Fuel and maintenance calculations respect `ORDER BY id DESC` (index `0` = newest).
