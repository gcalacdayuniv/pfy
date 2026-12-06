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
