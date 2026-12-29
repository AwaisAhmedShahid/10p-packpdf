# 10Pearls PackPDF — Application Architecture

10Pearls PackPDF turns a batch of invoice or receipt photos into a print-ready PDF completely inside the browser. The packing workspace, live preview, and PDF bytes are produced on the user's device. The network is used exclusively for Microsoft Entra ID single-tenant SSO (`@10pearls.com`).

## System Shape

```
Microsoft Entra ID (@10pearls.com single-tenant PKCE SSO)
        │
        ▼ (tenant ID + non-guest + exact @10pearls.com verified)
packing workspace (apps/web)
        │
        │  metadata, thumbnails, and a layout result
        ▼
application pipeline (packages/core)
        │
        ├── image reading (packages/image)
        ├── smart-row layout (packages/layout)
        └── PDF writer (packages/pdf)
                │
                ▼
           local file download (zero upload)
```

The packing screen calls the pipeline. It does not contain the packer. The PDF writer receives a finished layout and draws it. It does not choose positions.

## Package Boundaries

Dependency direction is strictly one-way with zero cycles:

```
shared
  ↑
config
  ↑
image          layout          pdf
  └──────────────┬─────────────┘
                 ↑
               core
                 ↑
             apps/web
```

| Package | May import | Must not import |
| --- | --- | --- |
| `shared` | nothing in this repo | config, image, layout, pdf, core, web |
| `config` | `shared` | image, layout, pdf, core, web |
| `image` | `shared`, `config` | layout, pdf, core, web, React |
| `layout` | `shared`, `config` | image, pdf, core, web, React, pdf-lib |
| `pdf` | `shared`, `config`, pdf-lib | layout, image, core, web, React |
| `core` | `shared`, `config`, `image`, `layout`, `pdf` | web, React |
| `apps/web` | the packages above, `@azure/msal-browser` | — |

## Pipeline & Layout Guarantees

1. **Analyze (`packages/image`):** Magic-byte validation (JPEG, PNG, WebP), dimensions, aspect ratio, EXIF orientation normalization, natural filename sorting. Unreadable files are flagged individually while the rest proceed.
2. **Layout (`packages/layout`):** Smart rows only. Guarantees no overlap, all images inside margins, aspect ratio preserved (no cropping), positive dimensions, every image placed once in order, 50 mm Balanced short-side floor, and 80% Auto-orientation heuristic.
3. **Render (`packages/pdf`):** `pdf-lib` places each image at its calculated rectangle scaled to ~150 DPI inside a dedicated Web Worker so the UI stays responsive and cancellable.

## Privacy & Security Model

The statement on the packing screen is: **Your images stay on your device.**

- No backend server receives file bytes, filenames, dimensions, thumbnails, or generated PDFs.
- No third-party scripts, analytics, ads, or billing SDKs are loaded.
- `apps/web/public/staticwebapp.config.json` enforces strict `Content-Security-Policy` (`connect-src 'self' https://login.microsoftonline.com`, `script-src 'self'`), HSTS, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, and `Referrer-Policy: no-referrer`.
- Microsoft Entra ID SSO runs via `@azure/msal-browser` using PKCE, `sessionStorage` cache, single-tenant authority, and strict verification of `tid`, non-guest status (`acct !== 1` and no `#EXT#`), and exact `@10pearls.com` email domain.
- A configurable per-job safety cap (`DEFAULT_MAX_IMAGES_PER_JOB = 100`, configurable via `VITE_MAX_IMAGES_PER_JOB` up to 500) protects browser memory without charging or blocking normal employee batches.
