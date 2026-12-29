---
name: test-driven-development
description: >-
  Write a failing test before production code for every 10Pearls PackPDF
  module and behavior. Use when adding or changing image reading, layout,
  PDF output, the pipeline, caps, Entra ID SSO validation, themes, or the
  packing screen in this repo.
---

# Test-driven development

Every behavior in this repo starts as a failing test. Then write the implementation that makes that test pass. Do not skip ahead to the packing screen, and do not land production code for a behavior that has no test.

## Order

Follow this order when the work is new. Stop when the tests for the current step pass, then go on.

1. Workspace defaults: paper, millimetres to points, the 50 mm floor, configurable per-job safety cap (default 100).
2. Image reading: type, dimensions, aspect ratio, EXIF rotation, natural filename order, one bad file rejected without failing the batch.
3. Layout: A4 and Letter, auto orientation, smart rows, page breaks, the 50 mm floor, a batch of about 100, and the hard rules.
4. PDF: pdf-lib writes a layout it did not choose. One test opens the result.
5. Pipeline: analyze, then layout, then render, as one function.
6. Auth & config: single-tenant `tid` check, exact `@10pearls.com` domain check, B2B guest rejection (`acct === 1`, `#EXT#`), expired token rejection, production fail-closed guard.
7. Screen & theme: drop, select, folder, clipboard paste, thumbnails, live controls, zoomable preview, worker progress & cancel, download, clear all, create another, light/dark/system persistence, responsive zero-overflow.
8. Privacy & security: a pack makes no request carrying image bytes, names, or the PDF, and `staticwebapp.config.json` enforces strict CSP and security headers.

## What a failing test looks like

- Put the test next to the module: `packages/<name>/src/<topic>.test.ts`, or under `apps/web/src` for the screen, auth, and theme.
- Name the behavior in the test title. A reader should know the rule without opening the implementation.
- Run the test and see it fail because the behavior is missing, not because the test is broken.
- Then implement the smallest amount of code that makes it pass.
- Do not weaken the assertion to get a green run.

## Hard rules that need a test

For every layout fixture:

- No two rectangles overlap.
- Every rectangle sits inside the margins.
- Width divided by height still matches the source aspect ratio.
- Width and height are greater than zero.
- Each source image appears once.

Also keep tests for: `invoice-2` before `invoice-10`, EXIF orientations 5–8 swapping the sides, a corrupt file leaving the rest of the batch intact, the per-job safety cap refusing batches above the configured limit (default 100), and Entra ID validation rejecting non-`10pearls.com` and B2B guest accounts.

## While changing code

- Add or adjust the test first, watch it fail, then change production code.
- A bug fix starts by reproducing the bug in a test.
- Do not commit commented-out tests, or tests that skip the hard cases to stay green.
- `pnpm typecheck`, `pnpm lint`, `pnpm test`, and `pnpm test:e2e` pass before the work is called done.

## Out of bounds

Do not add a command-line tool, a grid layout, ads, analytics, or a second packer inside a React component in order to make a test easier. Test the package that owns the behavior.
