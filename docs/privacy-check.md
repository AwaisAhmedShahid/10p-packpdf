# Privacy check

Verified against the local app at `http://127.0.0.1:47231`.

Playwright test: `authorized 10Pearls user can pack, zoom preview, download, and send zero image data over network` in `apps/web/e2e/pack.spec.ts`.

What it verifies:

1. Signs in as an authorized `@10pearls.com` employee.
2. Selects two PNG files, `invoice-2.png` and `invoice-10.png`.
3. Opens and closes the full-size zoom preview modal.
4. Generates the PDF and waits until Download is visible.
5. Inspects every network request the browser made from the moment files were selected.

Result: passed.

- Zero requests went to any third-party host.
- Zero requests targeted `/api/`.
- Zero request bodies contained a file name, PNG payload, or PDF bytes.
- The only additional URLs were local `blob:` URLs for thumbnails and the generated PDF download, which stay entirely inside the browser.

Additionally, `apps/web/src/packing/privacy.test.ts` statically verifies that `apps/web/index.html` contains no inline scripts or external script tags, no third-party analytics/ad scripts are present, and `apps/web/public/staticwebapp.config.json` enforces strict CSP (`script-src 'self'`, `connect-src 'self' https://login.microsoftonline.com`, `frame-ancestors 'none'`) and HSTS headers.
