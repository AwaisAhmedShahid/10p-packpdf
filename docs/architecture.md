# PackPDF — application architecture

PackPDF turns a batch of invoice photos into one PDF in the browser. The packing screen, the preview, and the file are produced on the device. The network is used only for an account: an email address, a sign-in session, and a plan of `free` or `pro`.

This document is the boundary the code has to keep. The MVP plan decides product scope. Where the original specification says “no account and no server,” the plan wins: Lemon Squeezy sells the subscription. Packing does not wait on live Lemon Squeezy keys.

## System shape

```
packing screen (apps/web)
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
           local file download

account pages (apps/web, separate routes)
        │
        ├── magic-link sign-in for two accounts
        ├── Lemon Squeezy checkout and customer portal
        └── webhook → plan row (free | pro)
```

The packing screen calls the pipeline. It does not contain the packer. The PDF writer receives a finished layout and draws it. It does not choose positions.

## Package boundaries

Dependency direction is one way. A package may import a package below it. Nothing imports upward. There is no cycle.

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
| `apps/web` | the packages above | — |

`layout` does not import `image`. It receives already-read image records from `shared`. `pdf` does not import `layout`. It receives an abstract `DocumentLayout` whose origin is the top left, and it translates that origin if pdf-lib’s origin is the bottom left. Calling the packer from the writer, or from a React component, is a broken build, not a style nit.

`apps/cli` is not part of this version. The split above is what lets a command-line tool appear later without rewriting the packer.

## Pipeline

One function, in `core`, runs the job:

1. **Analyze.** Type, dimensions, aspect ratio, EXIF rotation, natural filename order. One unreadable file is an error on that file. The rest continue.
2. **Layout.** Smart rows only. Returns pages of rectangles. No pixels, no PDF operators.
3. **Render.** pdf-lib places each rectangle. Images are scaled to about 150 DPI for the space they occupy, so a 6000×8000 original is not stored full size.

The preview uses the same layout result as the file. It does not have a second packer. Changing paper, orientation, margin, or gap recalculates the preview only. Generate builds the PDF, in a worker, so the page stays responsive.

Coordinates inside the layout engine are top-left, in PDF points. Millimetres become points with `points = mm × 72 / 25.4`.

## Layout rules the engine guarantees

- No overlap.
- Every image is fully inside the margins.
- Aspect ratio is unchanged. Nothing is cropped.
- Width and height are greater than zero.
- Each source image is placed once.
- Order is the order given (natural filename order, already applied).
- Balanced refuses a row whose shortest side would be under 50 mm. That floor lives in `packages/config`. A single image that cannot reach 50 mm on the page (an extreme ratio) is still placed, alone, as large as the page allows. The floor stops a crowded row. It does not drop a file.
- Auto orientation is portrait when at least 80% of the batch is portrait, landscape when at least 80% is landscape, and otherwise both orientations are tried and the tighter pack is kept. The choice is for the whole document. Images are not rotated one by one. EXIF is normalized before this step, so a phone photo is not laid out sideways.

Live controls are paper (A4 or Letter), orientation, margin, and gap. Density, layout mode, quality, aspect ratio, and rotation stay at the defaults and are not shown.

## Privacy rule

The sentence on the packing screen is exactly: **Your images stay on your device.**

That sentence is allowed only while it is true.

Image bytes never leave the device. The packing screen reads files with the browser, applies EXIF rotation, calculates the layout, draws the preview, and builds the PDF in memory. The download is a local file. Nothing on that path is an upload.

The packing screen loads no third-party script. No analytics, no ad script, no Lemon Squeezy script, no sign-in widget, and no font or script loaded from another origin. An ad script on that page could see the page, which would make the privacy line false. Ads are not in this release.

What may go online is the account, and only the account: an email address, a sign-in session, and the subscription status (`free` or `pro`). The plan check is one request. It sends the session and receives the plan. It must not include file names, file sizes, dimensions, EXIF, thumbnails, or the PDF.

The free path does not make that request. Ten images, no account, no network call during the job. If the plan check fails, Pro stays locked and the free path still works. A paid feature is never unlocked by sending a sample image to a server.

Error text shown to the person is not sent anywhere.

A determined person can edit the page and skip the cap. That is accepted. Uploading files to prove the subscription would make the privacy line false. PackPDF is a convenience product, not a lock on the file.

The screen keeps thumbnails and metadata. Full pixels are touched only while writing the PDF, off the main thread. Temporary object URLs are revoked after download and after Create Another.

## Accounts and Lemon Squeezy

Lemon Squeezy is the merchant of record. Checkout, the customer portal, the card, and payouts belong to Lemon Squeezy. PackPDF does not build billing screens, and it does not see the card.

Lemon Squeezy appears only on the account pages: sign-in, checkout, the customer portal link, and the webhook that sets a plan. Those pages are not the packing view.

There are exactly two accounts. Credentials live in local environment variables and are not committed.

| Account | What they can do |
| --- | --- |
| Admin (Awais) | Sign in and open one page that lists each account as free or Pro. The page cannot change a plan. |
| Test user | A Lemon Squeezy test-mode customer. In local development this account is Pro, so the 100-image path can be exercised without live keys. |

Sign-in is a magic link for those two emails and no others. There is no third account, no role editor, no invites, no refunds, and no search.

The webhook is the only writer of the plan. `subscription` events with an active status set Pro. Cancellation and expiry set free. The admin page reads the same row and shows nothing else.

Prices, when checkout is configured: $8/month or $60/year. Yearly is shown first. Live keys are not required to pack, to preview, or to run the free path. If the keys are absent, checkout and the portal say so, and packing still works.

## Caps

The cap is a count, not a watermark.

| Plan | Account | Images per job |
| --- | --- | --- |
| Free | None | 10 |
| Pro | Email sign-in | 100 |

If the batch is over the cap, every file stays on the device and in the list. Generate does not pack the first 10 and stay quiet. It states the limit and offers two actions: subscribe, or remove files down to the cap. Above 100, this version stops and says so.

## What this version refuses to become

No command-line tool, no grid layout, no ads, no analytics, no image storage bucket, and no route that accepts a file. No A3, Legal, or custom paper. No density other than Balanced, no quality other than Balanced. Intelligence, if it is added later, sits beside the packer. A basic PDF must still be possible with no model involved.
