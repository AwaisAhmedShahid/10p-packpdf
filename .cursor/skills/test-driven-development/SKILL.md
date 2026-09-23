---
name: test-driven-development
description: >-
  Write a failing test before production code for every PackPDF module and
  behavior. Use when adding or changing image reading, layout, PDF output,
  the pipeline, caps, accounts, webhooks, or the packing screen in this repo.
---

# Test-driven development

Every behavior in this repo starts as a failing test. Then write the implementation that makes that test pass. Do not skip ahead to the packing screen, and do not land production code for a behavior that has no test.

## Order

Follow this order when the work is new. Stop when the tests for the current step pass, then go on.

1. Workspace defaults: paper, millimetres to points, the 50 mm floor, free cap 10, Pro cap 100.
2. Image reading: type, dimensions, aspect ratio, EXIF rotation, natural filename order, one bad file rejected without failing the batch.
3. Layout: A4 and Letter, auto orientation, smart rows, page breaks, the 50 mm floor, a batch of about 100, and the hard rules.
4. PDF: pdf-lib writes a layout it did not choose. One test opens the result.
5. Pipeline: analyze, then layout, then render, as one function.
6. Screen: drop, select, folder, thumbnails, live controls, preview, worker progress, download, create another, the privacy line, free cap with no account.
7. Privacy: a free pack makes no request that carries image bytes, names, or the PDF.
8. Subscription: magic link for the two accounts, Lemon Squeezy checkout and portal, webhook, admin page, Pro cap of 100.

## What a failing test looks like

- Put the test next to the module: `packages/<name>/src/<topic>.test.ts`, or under `apps/web` for the screen and accounts.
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

Also keep tests for: `invoice-2` before `invoice-10`, EXIF orientations 5–8 swapping the sides, a corrupt file leaving the rest of the batch intact, the free cap refusing 11 images, and the Pro cap refusing 101.

## While changing code

- Add or adjust the test first, watch it fail, then change production code.
- A bug fix starts by reproducing the bug in a test.
- Do not commit commented-out tests, or tests that skip the hard cases to stay green.
- `pnpm test` and `pnpm typecheck` pass before the work is called done.

## Out of bounds

Do not add a command-line tool, a grid layout, ads, or a second packer inside a React component in order to make a test easier. Test the package that owns the behavior.
