import { deflateSync } from "node:zlib";
import { expect, test, type Page } from "@playwright/test";

function encodePng(width: number, height: number): Buffer {
  let crc = ~0;
  const crc32 = (buf: Buffer) => {
    crc = ~0;
    for (const byte of buf) {
      crc ^= byte;
      for (let i = 0; i < 8; i += 1) crc = (crc >>> 1) ^ (0xedb88320 & -(crc & 1));
    }
    return ~crc >>> 0;
  };
  const raw = Buffer.alloc((1 + width * 3) * height);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 2;
  const chunk = (type: string, data: Buffer) => {
    const length = Buffer.alloc(4);
    length.writeUInt32BE(data.length);
    const body = Buffer.concat([Buffer.from(type), data]);
    const sum = Buffer.alloc(4);
    sum.writeUInt32BE(crc32(body));
    return Buffer.concat([length, body, sum]);
  };
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk("IHDR", ihdr),
    chunk("IDAT", deflateSync(raw)),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

function pngFile(name: string, width = 80, height = 120) {
  return { name, mimeType: "image/png", buffer: encodePng(width, height) };
}

async function signInAs(page: Page, email: string, options?: { isGuest?: boolean }) {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "10Pearls PackPDF" })).toBeVisible();
  await page.getByLabel("Microsoft email").fill(email);
  if (options?.isGuest) {
    await page.getByLabel("Simulate external B2B guest account").check();
  }
  await page.getByRole("button", { name: /Sign in with Microsoft/i }).click();
}

test("unauthenticated visitors are gated behind 10Pearls Microsoft SSO", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByText("@10pearls.com SSO")).toBeVisible();
  await expect(page.getByTestId("file-input")).toHaveCount(0);
});

test("non-10pearls.com emails and B2B guest accounts are denied access", async ({ page }) => {
  await signInAs(page, "outsider@gmail.com");
  await expect(page.getByRole("heading", { name: /Access restricted to 10Pearls/i })).toBeVisible();
  await expect(page.getByText(/outsider@gmail\.com/i)).toBeVisible();
  await expect(page.getByTestId("file-input")).toHaveCount(0);

  await page.getByRole("button", { name: /Switch Microsoft account/i }).click();
  await expect(page.getByLabel("Microsoft email")).toBeVisible();

  await signInAs(page, "contractor@10pearls.com", { isGuest: true });
  await expect(page.getByRole("heading", { name: /Access restricted to 10Pearls/i })).toBeVisible();
  await expect(page.getByText(/External guest accounts/i)).toBeVisible();
});

test("authorized 10Pearls user can pack, zoom preview, download, and send zero image data over network", async ({
  page,
}) => {
  const requests: { url: string; body: string }[] = [];
  page.on("request", (request) => {
    requests.push({ url: request.url(), body: request.postData() ?? "" });
  });

  await signInAs(page, "awais@10pearls.com");
  await expect(page.getByText("Your images stay on your device.").first()).toBeVisible();
  await expect(page.getByText("awais@10pearls.com")).toBeVisible();

  const beforeFiles = requests.length;
  await page.getByTestId("file-input").setInputFiles([pngFile("invoice-2.png"), pngFile("invoice-10.png", 90, 140)]);
  await expect(page.getByText("invoice-2.png", { exact: true })).toBeVisible();
  await expect(page.getByText("2 / 100 ready")).toBeVisible();

  // Open and close zoom preview modal
  await page.getByRole("button", { name: "Zoom preview" }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);

  // Generate PDF and verify Download link
  await page.getByRole("button", { name: "Generate PDF" }).click();
  await expect(page.getByRole("link", { name: "Download" })).toBeVisible();

  // Verify zero third-party or upload requests during packing
  const duringJob = requests.slice(beforeFiles);
  const thirdParty = duringJob.filter((request) => {
    if (request.url.startsWith("blob:") || request.url.startsWith("data:")) return false;
    const host = new URL(request.url).host;
    return host !== "127.0.0.1:47231" && host !== "localhost:47231";
  });
  expect(thirdParty).toEqual([]);

  const carryingImages = duringJob.filter(
    (request) =>
      request.url.includes("/api/") ||
      request.body.includes("invoice-") ||
      request.body.includes("PNG") ||
      request.body.includes("%PDF"),
  );
  expect(carryingImages).toEqual([]);
});

test("batches above 100 images stay listed, show the cap warning without billing links, and clear cleanly", async ({
  page,
}) => {
  await signInAs(page, "awais@10pearls.com");
  const tiny = encodePng(12, 16);
  const files = Array.from({ length: 101 }, (_, index) => ({
    name: `receipt-${index + 1}.png`,
    mimeType: "image/png",
    buffer: tiny,
  }));

  await page.getByTestId("file-input").setInputFiles(files);
  await expect(page.getByRole("alert")).toContainText("100");
  await expect(page.getByRole("alert")).not.toContainText(/Subscribe/i);

  await page.getByRole("button", { name: "Generate PDF" }).click();
  await expect(page.getByRole("link", { name: "Download" })).toHaveCount(0);

  await page.getByRole("button", { name: "Clear all" }).click();
  await expect(page.getByText("receipt-1.png", { exact: true })).toHaveCount(0);
});

test("light and dark mode toggle persists across reload and has no horizontal overflow on desktop or mobile", async ({
  page,
}) => {
  await signInAs(page, "awais@10pearls.com");

  await page.getByRole("radio", { name: "Dark mode" }).click();
  await expect(page.locator("html")).toHaveClass(/\bdark\b/);

  await page.reload();
  await expect(page.locator("html")).toHaveClass(/\bdark\b/);

  await page.getByRole("radio", { name: "Light mode" }).click();
  await expect(page.locator("html")).not.toHaveClass(/\bdark\b/);

  // Desktop viewport overflow check
  await page.setViewportSize({ width: 1280, height: 800 });
  const desktopOverflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
  expect(desktopOverflow).toBe(false);

  // Mobile viewport overflow check
  await page.setViewportSize({ width: 375, height: 812 });
  const mobileOverflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
  expect(mobileOverflow).toBe(false);
});
