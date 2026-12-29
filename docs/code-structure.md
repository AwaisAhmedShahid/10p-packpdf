# 10Pearls PackPDF — Code Structure

pnpm monorepo written in strict TypeScript.

```
superpackpdf/
├── .github/workflows/       CI verification and Azure Static Web Apps deployment
├── infra/                   Azure Static Web Apps Bicep IaC template
├── apps/
│   └── web/
│       ├── public/          staticwebapp.config.json (CSP/HSTS) & theme-init.js
│       ├── e2e/             Playwright end-to-end & privacy audit specs
│       └── src/
│           ├── auth/        MSAL Entra ID SSO provider, config & @10pearls.com validator
│           ├── theme/       Light / Dark / System provider and toggle
│           ├── packing/     Dropzone, clipboard paste, gallery, live settings, zoomable preview, store
│           ├── workers/     Off-main-thread Web Worker calling @packpdf/core
│           └── components/  Semantic Tailwind/shadcn UI primitives, BrandMark, ErrorBoundary
├── packages/
│   ├── shared/              Core types, filename sanitizer, typed errors
│   ├── config/              Paper sizes, defaults, layout constants, configurable cap evaluator
│   ├── image/               Magic-byte inspection, EXIF orientation, natural sorting, browser thumbnails
│   ├── layout/              Smart-row layout engine with invariant guarantees
│   ├── pdf/                 pdf-lib document renderer (top-left to bottom-left translation)
│   └── core/                analyze → layout → render orchestrator
└── docs/                    Architecture, code structure, and Azure deployment runbook
```

Dependency direction: `web → core → (image, layout, pdf) → config → shared`.
