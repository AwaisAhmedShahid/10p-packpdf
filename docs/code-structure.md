# PackPDF — code structure

pnpm monorepo. TypeScript throughout. The packing logic does not live in the interface, and the PDF writer does not choose positions.

```
superpackpdf/
├── apps/
│   └── web/                 React site. The only app in this version.
├── packages/
│   ├── shared/              Types used by every package.
│   ├── config/              Defaults and the numbers the packer is not allowed to invent.
│   ├── image/               Read a file. Do not place it.
│   ├── layout/              Place rectangles. Do not draw them.
│   ├── pdf/                 Draw a layout. Do not decide it.
│   └── core/                analyze → layout → render.
├── docs/
├── .cursor/skills/
├── package.json
├── pnpm-workspace.yaml
├── tsconfig.base.json
└── vitest.config.ts
```

`apps/cli` is not created. No Express app, no database of images, no route that accepts a file.

## apps/web

The site people open. React, Vite, Tailwind, shadcn/ui, Zustand, and Zod.

| Path | Owns |
| --- | --- |
| `src/packing/` | Drop, select, folder, thumbnails, remove, live controls, preview, progress, download, create another, the privacy line, the free cap of 10. |
| `src/workers/` | PDF generation off the main thread. Progress messages. Full pixels live here only while the file is written. |
| `src/account/` | Magic-link sign-in, checkout links, customer portal, webhook handling, the admin status page. Not imported by the packing view as a script, and never given image bytes. |
| `src/components/ui/` | shadcn/ui primitives. |

Routes:

| Path | Who |
| --- | --- |
| `/` | Packing screen. No third-party script. No Lemon Squeezy. |
| `/account` | Sign-in, yearly and monthly checkout, customer portal. |
| `/admin` | Admin only. Each account shown as free or Pro. No other controls. |

The preview calls `calculateLayout`. It does not reimplement row packing. The worker calls `generatePdf` from `core`. Zustand holds metadata and thumbnail URLs. File bytes sit in a map outside React state.

Zod checks the live settings before they reach the packer: A4 or Letter, orientation, margin, gap. Density, layout, quality, aspect ratio, and rotation stay on the defaults and have no controls.

## packages/shared

Types and nothing that decides a layout.

- `ImageAsset` — id, name, type, byte size, oriented width and height, aspect ratio, orientation, status.
- `PdfConfig` — paper, orientation, margin, gap, and the fixed defaults.
- `LayoutItem`, `PageLayout`, `DocumentLayout` — rectangles, origin at the top left.
- `Plan` — `free` or `pro`.
- Cap decision and PDF file-name sanitizing. These are pure and shared so the screen and the tests use one implementation.
- Typed errors: unsupported image, invalid image, layout, PDF generation.

No React, no pdf-lib, no I/O.

## packages/config

The numbers. Algorithms read them from here instead of scattering literals.

- Default config: A4, orientation Auto, margin 5 mm, gap 3 mm, density Balanced, layout Auto (smart rows), quality Balanced, aspect ratio kept, rotation off, output name `invoices.pdf`.
- Paper sizes in points: A4 `595.28 × 841.89`, Letter `612 × 792`.
- `points = mm × 72 / 25.4`.
- Minimum short side for Balanced: 50 mm.
- Auto-orientation threshold: 80%.
- Row candidates: 1, 2, 3, or 4 images, in the order given.
- Score weights: coverage 0.40, readability 0.35, density 0.15, whitespace 0.10. The person never sees a score.
- Free cap 10. Pro cap 100.
- Embed target: 150 DPI.

## packages/image

Reads bytes. Browser pixels stay behind a browser entry (`@packpdf/image/browser`) so Node tests do not need a DOM.

- Magic bytes for JPEG, PNG, and WebP. Anything else is rejected. HEIC and TIFF are rejected.
- Width, height, aspect ratio, portrait / landscape / square.
- EXIF orientation on JPEG, applied to the dimensions before packing.
- Natural filename order (`invoice-2` before `invoice-10`).
- A bad file returns an error for that name. The batch function does not throw it away with the rest.

The package does not pack and does not write a PDF.

## packages/layout

Smart rows only. Input is image records plus `PdfConfig`. Output is `DocumentLayout`.

- Usable area is the page minus the margins.
- A row shares one height. Widths follow aspect ratios. The row is justified to the usable width.
- The next one to four images are scored. The winner is placed. The search does not permute the batch.
- A row whose shortest side would be under 50 mm is refused. A later row starts when the next one would cross the bottom margin.
- Auto orientation follows the 80% rule, then a tighter-pack comparison.
- Invariants are the contract: no overlap, inside the margins, aspect ratio unchanged, positive size, each image once.

No React. No pdf-lib. No file access.

## packages/pdf

pdf-lib behind a renderer interface, so a Node writer can be added with a command-line tool later without touching the packer.

- Creates the document, one page per `PageLayout`, at that page’s size.
- Draws each image at the layout rectangle after translating the top-left origin.
- Does not call `calculateLayout`, does not score rows, and does not import `packages/layout`.
- Target pixel size is about 150 DPI for the rectangle on the page, and never an upscale. The browser worker performs the resample. The writer embeds the bytes it is given.

## packages/core

`generatePdf` is the function the screen calls.

1. Analyze the batch.
2. Lay out the ready images.
3. Render that layout.

It reports progress by stage. It returns the PDF bytes, the layout, the rejected files, and a sanitized file name. It does not know about Lemon Squeezy, sessions, or React.

## Tests

Vitest covers conversion, image reading, natural order, the layout invariants (including a batch of about 100), PDF output, the pipeline, the caps, the webhook, and the magic-link rules.

Playwright covers the browser path: a free pack, the cap message, and a network log that shows no request carrying image bytes, names, or the PDF.

A failing test is written before the production code for each behavior. See `.cursor/skills/test-driven-development/SKILL.md`.

## Local environment

`.env.example` lists the names. `.env` is not committed.

- Admin email and test-user email.
- Lemon Squeezy test-mode API key, webhook secret, store id, and the monthly and yearly variant ids.

Packing runs with those values empty. The test user is Pro in the local account store so the larger cap can be tried. Checkout and the portal stay quiet until the keys exist.

## Dependency direction, repeated

`web → core → (image, layout, pdf) → config → shared`

`layout` does not import React. `core` does not import `web`. `pdf` does not import `layout`. The packing screen does not import the Lemon Squeezy client.
