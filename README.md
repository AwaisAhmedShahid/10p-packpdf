# PackPDF

Pack a batch of invoice photos into one PDF in the browser. The packing screen reads the files, lays them out, and builds the PDF on this computer. Image bytes never leave the device.

A free job is 10 images and needs no account. Pro is 100 images, sold through Lemon Squeezy at $60/year or $8/month. Live Lemon Squeezy keys are not required to pack.

## Run

```bash
pnpm install
cp .env.example .env
pnpm dev
```

Open [http://127.0.0.1:47231](http://127.0.0.1:47231).

The local `.env` names the two accounts. With no mail server, the account page shows the magic link on this computer. The test user starts on Pro. Checkout and the customer portal stay quiet until test-mode keys are filled in. They are not committed.

## Checks

```bash
pnpm test
pnpm typecheck
pnpm lint
pnpm build
pnpm test:e2e
```

## Layout

See `docs/architecture.md` and `docs/code-structure.md`. The packer is not in the interface, and the PDF writer does not choose positions.
