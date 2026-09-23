# Privacy check

Recorded against the local app at `http://127.0.0.1:47231` on 23 September 2026.

Playwright test: `a free pack sends no image bytes, names, or PDF` in `apps/web/e2e/pack.spec.ts`.

What it did:

1. Opened the packing screen with no account.
2. Selected two PNG files, `invoice-2.png` and `invoice-10.png`.
3. Generated the PDF and waited until Download was on the page.
4. Read every request the browser made from the moment the files were chosen.

Result: passed.

- No request went to a host other than this computer.
- No request URL was `/api/`, so the free path made no plan check.
- No request body contained a file name, the PNG payload, or the PDF.
- The only extra URLs were `blob:` addresses for the on-screen thumbnails. Those stay in the browser.

The packing bundle from `pnpm build` does not contain Lemon Squeezy, Supabase, or an ad script. Checkout and the customer portal are in the account chunk, which the packing screen does not load.
