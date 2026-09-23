import { deflateSync } from "node:zlib";
import { expect, test } from "@playwright/test";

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

test("a free pack sends no image bytes, names, or PDF", async ({ page }) => {
  const requests: { url: string; body: string }[] = [];
  page.on("request", (request) => {
    requests.push({ url: request.url(), body: request.postData() ?? "" });
  });

  await page.goto("/");
  await expect(page.getByText("Your images stay on your device.").first()).toBeVisible();
  const beforeGenerate = requests.length;
  await page.getByTestId("file-input").setInputFiles([pngFile("invoice-2.png"), pngFile("invoice-10.png", 90, 140)]);
  await expect(page.getByText("invoice-2.png", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Generate PDF" }).click();
  await expect(page.getByRole("link", { name: "Download" })).toBeVisible();

  const duringJob = requests.slice(beforeGenerate);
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

test("eleven images stay listed and are not packed on the free plan", async ({ page }) => {
  await page.goto("/");
  await page.getByTestId("file-input").setInputFiles(
    Array.from({ length: 11 }, (_, index) => pngFile(`invoice-${index + 1}.png`, 40, 60)),
  );
  await expect(page.getByRole("alert")).toContainText("10");
  await page.getByRole("button", { name: "Generate PDF" }).click();
  await expect(page.getByRole("link", { name: "Download" })).toHaveCount(0);
  await expect(page.getByText("invoice-11.png", { exact: true })).toBeVisible();
});

test("the admin sees free or Pro after a magic link", async ({ page }) => {
  await page.goto("/account");
  await page.getByLabel("Email").fill("awais@localhost");
  await page.getByRole("button", { name: "Email me a sign-in link" }).click();
  await page.getByRole("link", { name: "Open sign-in link" }).click();
  await expect(page.getByText("Signed in as awais@localhost")).toBeVisible();
  await page.getByRole("link", { name: "Admin status" }).click();
  await expect(page.getByRole("cell", { name: "awais@localhost" })).toBeVisible();
  await expect(page.getByRole("cell", { name: "Free" })).toBeVisible();
  await expect(page.getByRole("cell", { name: "pro@localhost" })).toBeVisible();
  await expect(page.getByRole("cell", { name: "Pro", exact: true })).toBeVisible();
  await expect(page.getByRole("button")).toHaveCount(0);
});
