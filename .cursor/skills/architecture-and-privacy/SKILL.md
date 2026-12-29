---
name: architecture-and-privacy
description: >-
  Keep 10Pearls PackPDF package boundaries, Entra ID SSO rules, and the
  on-device privacy rule. Use when adding features, dependencies, scripts,
  auth changes, layout, PDF writing, or any change that could move image
  bytes, file names, or a third-party script onto the packing screen.
---

# Architecture boundaries and the privacy rule

Read `docs/architecture.md` and `docs/code-structure.md` before changing structure. Those documents win over a shorter path.

## Dependency direction

```
web → core → image, layout, pdf → config → shared
```

- `shared` has types. It does not pack, render, or talk to the network.
- `config` holds defaults, paper sizes, the 50 mm floor, score weights, and the configurable per-job safety cap (`DEFAULT_MAX_IMAGES_PER_JOB = 100`).
- `image` reads bytes. It does not place images.
- `layout` returns rectangles. It does not import React, pdf-lib, or the PDF package.
- `pdf` draws a `DocumentLayout`. It does not import `layout` and it does not choose positions. Origin in the layout is top-left. The writer translates if the library’s origin differs.
- `core` runs analyze, then layout, then render. It does not import the web app.
- The packer is not copied into the UI. The preview calls the layout package. The worker calls `core`.

`apps/cli` is not part of this version. Do not add it.

## Privacy rule

The packing screen says, exactly: Your images stay on your device.

Keep that sentence true.

- Image bytes never leave the device. No upload, no image field on a request, no beacon, no analytics event that includes a file name, a size, a dimension, EXIF, a thumbnail, or the PDF.
- The app loads no third-party script, ad script, analytics SDK, or external font.
- `apps/web/public/staticwebapp.config.json` enforces strict CSP (`script-src 'self'`, `connect-src 'self' https://login.microsoftonline.com`, `frame-ancestors 'none'`, `object-src 'none'`).
- Error text stays on the device.
- Full-size pixels are not stored in React state. Thumbnails and metadata are. Revoke object URLs on file removal, Clear All, download reset, and Create Another.

## Authentication (Microsoft Entra ID)

- Single-tenant Microsoft Entra ID SPA authentication via `@azure/msal-browser` using Authorization Code Flow with PKCE and `sessionStorage` token cache.
- Minimal scopes only: `["openid", "profile", "email"]`.
- Every signed-in account must pass `validateEnterpriseAccount` (`apps/web/src/auth/validator.ts`):
  - Exact tenant ID (`tid`) match
  - Non-guest member check (reject `acct === 1` and `#EXT#` UPNs)
  - Exact `@10pearls.com` email domain match
  - Non-expired ID token
- Production builds fail closed when `VITE_AZURE_CLIENT_ID` or `VITE_AZURE_TENANT_ID` is missing. `VITE_DEV_AUTH_BYPASS` must never be active when `import.meta.env.PROD === true`.

## Safety Cap

Default limit is 100 images per PDF (configurable `1`–`500` via `VITE_MAX_IMAGES_PER_JOB`) to protect browser memory. Over the cap, keep every file in the list, do not silently truncate the batch, and tell the user how many images to remove.

## Before finishing a change

If the change touches the packing screen or auth shell, confirm:
- No third-party scripts or trackers are loaded.
- `apps/web/public/staticwebapp.config.json` keeps strict CSP and security headers.
- Playwright E2E verifies a pack performs zero requests carrying image bytes, file names, or the PDF.
