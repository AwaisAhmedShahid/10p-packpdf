# 10Pearls PackPDF

> **On-device invoice & receipt image-to-PDF packer — built for 10Pearls teams on Microsoft Azure.**

**10Pearls PackPDF** turns batches of invoice, receipt, or document photos into clean, print-ready PDFs completely inside the browser. **Image bytes, filenames, dimensions, thumbnails, and generated PDFs never leave the user's device.**

Access is free for all **10Pearls** employees and restricted to verified **`@10pearls.com` Microsoft Entra ID** work accounts.

---

## Demo

Watch the 35-second walkthrough showing how employees can combine pharmacy receipts, lab bills, clinic slips, and radiology invoices into one print-ready medical claim PDF in seconds — with **0 bytes uploaded**:

![10Pearls PackPDF — Medical Bills to PDF Demo](docs/demo/10pearls-packpdf-demo.gif)

- **[Download Full HD Video (1280×720 MP4)](https://github.com/AwaisAhmedShahid/10p-packpdf/raw/main/docs/demo/10pearls-packpdf-demo.mp4)**

---

## Features

- **100% Client-Side Privacy** — Image inspection, EXIF orientation normalization, smart-row layout, and 150 DPI PDF rendering all run locally in the browser and a dedicated Web Worker. Zero backend file uploads, zero third-party analytics, zero trackers.
- **Single-Tenant Microsoft Entra ID SSO (`@10pearls.com`)** — OAuth 2.0 Authorization Code Flow with PKCE via `@azure/msal-browser`, enforcing:
  - Exact 10Pearls tenant ID (`tid`) match
  - Exact `@10pearls.com` email domain match (rejects personal accounts, lookalikes, and subdomains)
  - Automatic rejection of external B2B guest accounts (`acct === 1` and `#EXT#` UPNs)
  - Ephemeral `sessionStorage` token cache & fail-closed production startup
- **Smart-Row Packing Engine** — Automatically arranges JPEG, PNG, and WebP images into justified rows with zero overlap, preserved aspect ratios (no cropping), a 50 mm minimum readability floor, and an 80% auto-orientation heuristic across A4 or Letter paper.
- **Fast Workspace UX** — Drag-and-drop files or folders, paste screenshots directly from clipboard (`Ctrl+V` / `Cmd+V`), natural filename sorting (`invoice-2.png` before `invoice-10.png`), `Remove skipped`, `Clear all`, in-progress worker cancellation, and configurable per-job safety cap (default 100 images).
- **Interactive Live Preview** — Instant page layout preview with paper/orientation badges, keyboard arrow pagination, and a full-size **Zoom / Inspect modal**.
- **Light, Dark & System Themes** — 10Pearls Teal & Charcoal design tokens with FOUC-free initialization and WCAG AA contrast across desktop, tablet, and mobile viewports.
- **Azure Production Ready** — Hardened Azure Static Web Apps CSP & security headers (`staticwebapp.config.json`), Bicep Infrastructure-as-Code (`infra/main.bicep`), and GitHub Actions CI/CD workflows.

---

## Architecture

```text
Microsoft Entra ID (@10pearls.com single-tenant PKCE SSO)
        │
        ▼ (tenant ID + non-guest + exact @10pearls.com verified)
apps/web (React 19, Vite, Tailwind, Zustand, Zod)
        │
        │  metadata, thumbnails, live preview layout
        ▼
packages/core (analyze → layout → render pipeline)
        ├── packages/image   (magic bytes, EXIF orientation, natural sort, thumbnails)
        ├── packages/layout  (smart-row packer with geometric invariants)
        └── packages/pdf     (pdf-lib 150 DPI renderer inside Web Worker)
                │
                ▼
         Local Blob Download (zero network uploads)
```

Strict one-way package boundaries are enforced across the monorepo:

```text
web → core → (image, layout, pdf) → config → shared
```

---

## Quick Start (Local Development)

### Prerequisites
- **Node.js** `20+` (CI uses Node `22`)
- **pnpm** `11+` (`corepack enable`)

### 1. Install dependencies & configure environment

```bash
git clone https://github.com/AwaisAhmedShahid/10p-packpdf.git
cd 10p-packpdf
pnpm install
cp .env.example .env
```

### 2. Choose local auth mode

- **Fast local dev (no Azure App Registration needed):** set `VITE_DEV_AUTH_BYPASS=true` in `.env`. This enables a local Dev SSO Simulator (permanently disabled in production builds) so you can test valid `@10pearls.com` logins as well as external email and B2B guest rejections.
- **Live Microsoft Entra ID locally:** set `VITE_DEV_AUTH_BYPASS=false` and fill in `VITE_AZURE_CLIENT_ID` and `VITE_AZURE_TENANT_ID` (with `http://127.0.0.1:47231` registered as an SPA Redirect URI in Entra ID).

### 3. Run the app

```bash
pnpm dev
```

Open [http://127.0.0.1:47231](http://127.0.0.1:47231).

---

## Environment Variables

Defined in [`.env.example`](.env.example):

| Variable | Required in Prod | Default | Description |
| --- | --- | --- | --- |
| `VITE_AZURE_CLIENT_ID` | Yes | — | Microsoft Entra ID Application (client) ID (UUID) |
| `VITE_AZURE_TENANT_ID` | Yes | — | 10Pearls Entra ID Directory (tenant) ID (UUID) |
| `VITE_ALLOWED_EMAIL_DOMAIN` | No | `10pearls.com` | Exact allowed Microsoft email domain |
| `VITE_AZURE_REDIRECT_URI` | No | `window.location.origin` | Optional explicit OAuth redirect URI |
| `VITE_MAX_IMAGES_PER_JOB` | No | `100` | Per-PDF image safety cap (`1`–`500`) |
| `VITE_DEV_AUTH_BYPASS` | Never (`false`) | `false` | Local dev/E2E SSO simulator; ignored when `import.meta.env.PROD === true` |

---

## Deploying to Microsoft Azure

This repository includes everything required for zero-backend hosting on **Azure Static Web Apps**:

1. **Entra ID App Registration:** Create a **Single-tenant** SPA registration, disable Implicit Grant flows (PKCE only), and add the optional `acct` ID token claim to detect B2B guests.
2. **Infrastructure as Code:** Provision Azure Static Web Apps using [`infra/main.bicep`](infra/main.bicep):
   ```bash
   az group create --name rg-tenpearls-packpdf-prod --location eastus2
   cp infra/main.bicepparam.example infra/main.bicepparam
   az deployment group create \
     --resource-group rg-tenpearls-packpdf-prod \
     --template-file infra/main.bicep \
     --parameters infra/main.bicepparam
   ```
3. **GitHub Actions CI/CD:** Configure the `production` GitHub Environment with `VITE_AZURE_CLIENT_ID`, `VITE_AZURE_TENANT_ID`, and secret `AZURE_STATIC_WEB_APPS_API_TOKEN`, then push to `main` to deploy automatically via [`.github/workflows/deploy-azure.yml`](.github/workflows/deploy-azure.yml).

See **[`docs/azure-deployment.md`](docs/azure-deployment.md)** for the full step-by-step runbook and InfoSec compliance checklist.

---

## Security & Privacy Highlights

- **Hardened HTTP Headers** ([`apps/web/public/staticwebapp.config.json`](apps/web/public/staticwebapp.config.json)):
  - `Content-Security-Policy`: `script-src 'self'` (no `'unsafe-inline'`), `connect-src 'self' https://login.microsoftonline.com`, `frame-ancestors 'none'`, `object-src 'none'`
  - `Strict-Transport-Security: max-age=31536000; includeSubDomains; preload`
  - `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`, `Cross-Origin-Opener-Policy: same-origin`
- **Automated Privacy Audit:** Both Vitest static checks and Playwright network inspection assert that zero image bytes, filenames, or PDFs ever leave the browser during a job.

---

## Scripts & Verification

```bash
pnpm typecheck   # Strict TypeScript check across all packages and apps
pnpm lint        # ESLint across the monorepo
pnpm test        # Vitest unit & component tests (packages + auth + theme + store + privacy)
pnpm build       # Production Vite build (apps/web/dist)
pnpm test:e2e    # Playwright end-to-end tests (SSO gate, packing, privacy audit, dark mode, responsive)
```

---

## Repository Structure

```text
10p-packpdf/
├── .github/workflows/          CI quality gates & Azure Static Web Apps deploy
├── infra/                      Azure Static Web Apps Bicep IaC template
├── apps/web/                   React SPA, MSAL SSO, theme system, Web Worker, Playwright E2E
├── packages/
│   ├── shared/                 Shared TypeScript types, filename sanitizer, typed errors
│   ├── config/                 Paper dimensions, layout constants, configurable cap evaluator
│   ├── image/                  Magic-byte parser, EXIF orientation, natural sorting, thumbnails
│   ├── layout/                 Smart-row layout engine with invariant tests
│   ├── pdf/                    pdf-lib renderer (150 DPI, coordinate translation)
│   └── core/                   analyze → layout → render orchestrator
└── docs/
    ├── azure-deployment.md     Entra ID, Bicep, GitHub Actions & InfoSec runbook
    ├── architecture.md         System architecture & privacy boundaries
    └── code-structure.md       Monorepo layout & dependency rules
```
