---
name: architecture-and-privacy
description: >-
  Keep PackPDF package boundaries and the privacy rule. Use when adding
  features, dependencies, scripts, account pages, layout, PDF writing, or
  any change that could move image bytes, file names, or a third-party
  script onto the packing screen.
---

# Architecture boundaries and the privacy rule

Read `docs/architecture.md` and `docs/code-structure.md` before changing structure. Those documents win over a shorter path.

## Dependency direction

```
web → core → image, layout, pdf → config → shared
```

- `shared` has types. It does not pack, render, or talk to the network.
- `config` holds defaults, paper sizes, the 50 mm floor, score weights, and the caps (free 10, Pro 100).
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
- The packing screen loads no third-party script. No ad script, no analytics, no Lemon Squeezy.js, no sign-in widget, no font from another origin.
- Lemon Squeezy belongs on the account pages only: checkout, the customer portal, and the webhook. Not on the packing view.
- The free path makes no plan request. Ten images, no account, no network call during the job.
- A signed-in plan check sends the session and receives `free` or `pro`. Nothing else.
- If that check fails, Pro stays locked and the free path still works.
- Do not unlock Pro by uploading a sample image. A person who bypasses the cap in the browser is accepted. Do not “fix” that by packing on a server.
- Error text stays on the device.
- Full-size pixels are not stored in React state. Thumbnails and metadata are. Revoke object URLs after download and after Create Another.

## Accounts

Exactly two accounts, emails in local env, never committed to git.

- Admin sees one page: each account, free or Pro. That page does not change the plan.
- The test user is the Pro path (100 images). Live Lemon Squeezy keys are not required to pack.
- The webhook is what sets Pro or free.
- No third account, no ads, no coupons, no team seats, no in-app card form.

## Caps

Free is 10 images. Pro is 100. Over the cap, keep every file in the list. Do not silently pack the first 10. Tell the person the limit, and offer subscribe or remove files down to the cap.

## Before finishing a change

If the change touches the packing screen, confirm its module graph still has no third-party script and that a free pack performs no request carrying image bytes, names, or the PDF.
