import { describe, expect, it } from "vitest";
import { DEFAULT_PDF_CONFIG, mmToPoints, pageSize } from "@packpdf/config";
import type { DocumentLayout, ImageAsset, LayoutItem, PdfConfig } from "@packpdf/shared";
import { calculateLayout } from "@packpdf/layout";

function asset(name: string, width: number, height: number): ImageAsset {
  return {
    id: name,
    name,
    source: "local",
    mimeType: "image/jpeg",
    fileSize: 1000,
    width,
    height,
    aspectRatio: width / height,
    orientation: width === height ? "square" : height > width ? "portrait" : "landscape",
    status: "ready",
  };
}

function portraits(count: number, width = 2100, height = 2970): ImageAsset[] {
  return Array.from({ length: count }, (_, index) =>
    asset(`invoice-${String(index + 1).padStart(3, "0")}.jpg`, width, height),
  );
}

function config(overrides: Partial<PdfConfig> = {}): PdfConfig {
  return { ...DEFAULT_PDF_CONFIG, ...overrides };
}

function items(layout: DocumentLayout): LayoutItem[] {
  return layout.pages.flatMap((page) => page.items);
}

function overlaps(a: LayoutItem, b: LayoutItem): boolean {
  return a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;
}

function expectHardRules(layout: DocumentLayout, images: ImageAsset[], pdf: PdfConfig): void {
  const margin = mmToPoints(pdf.margin);
  const placed = items(layout);
  expect(layout.totalImages).toBe(images.length);
  expect(layout.totalPages).toBe(layout.pages.length);
  expect(placed).toHaveLength(images.length);
  expect(new Set(placed.map((item) => item.imageId)).size).toBe(images.length);

  const byId = new Map(images.map((image) => [image.id, image]));
  for (const page of layout.pages) {
    expect(page.items.length).toBeGreaterThan(0);
    for (let i = 0; i < page.items.length; i += 1) {
      const item = page.items[i];
      if (!item) continue;
      expect(item.width).toBeGreaterThan(0);
      expect(item.height).toBeGreaterThan(0);
      expect(item.rotation).toBe(0);
      expect(item.x).toBeGreaterThanOrEqual(margin - 0.05);
      expect(item.y).toBeGreaterThanOrEqual(margin - 0.05);
      expect(item.x + item.width).toBeLessThanOrEqual(page.width - margin + 0.05);
      expect(item.y + item.height).toBeLessThanOrEqual(page.height - margin + 0.05);
      const source = byId.get(item.imageId);
      expect(source).toBeDefined();
      if (source) expect(item.width / item.height).toBeCloseTo(source.aspectRatio, 3);
      for (let j = i + 1; j < page.items.length; j += 1) {
        const other = page.items[j];
        if (other) expect(overlaps(item, other)).toBe(false);
      }
    }
  }
}

describe("calculateLayout", () => {
  it("returns an empty document for no images", () => {
    const layout = calculateLayout([], config());
    expect(layout).toEqual({ pages: [], totalImages: 0, totalPages: 0 });
  });

  it("places one portrait image inside an A4 page", () => {
    const images = portraits(1);
    const pdf = config();
    const layout = calculateLayout(images, pdf);
    expectHardRules(layout, images, pdf);
    expect(layout.totalPages).toBe(1);
    expect(layout.pages[0]?.width).toBeCloseTo(pageSize("A4", "PORTRAIT").width, 2);
    expect(layout.pages[0]?.height).toBeCloseTo(pageSize("A4", "PORTRAIT").height, 2);
  });

  it("packs 2, 6, and 10 portrait scans without breaking the hard rules", () => {
    for (const count of [2, 6, 10]) {
      const images = portraits(count);
      const pdf = config();
      const layout = calculateLayout(images, pdf);
      expectHardRules(layout, images, pdf);
    }
  });

  it("keeps a typical portrait batch near two or three per row and 12 pages for 100", () => {
    const images = portraits(100);
    const pdf = config();
    const layout = calculateLayout(images, pdf);
    expectHardRules(layout, images, pdf);
    expect(layout.totalPages).toBe(12);
    const floor = mmToPoints(50) - 0.05;
    for (const item of items(layout)) {
      expect(Math.min(item.width, item.height)).toBeGreaterThanOrEqual(floor);
    }
  });

  it("uses Letter when asked, in the selected orientation", () => {
    const images = portraits(4);
    const pdf = config({ paper: "LETTER", orientation: "LANDSCAPE" });
    const layout = calculateLayout(images, pdf);
    expectHardRules(layout, images, pdf);
    expect(layout.pages[0]?.width).toBe(792);
    expect(layout.pages[0]?.height).toBe(612);
  });

  it("chooses portrait when at least 80% of the batch is portrait", () => {
    const images = [...portraits(8), asset("wide-a.jpg", 2000, 1000), asset("wide-b.jpg", 2000, 1000)];
    const layout = calculateLayout(images, config({ orientation: "AUTO" }));
    expect(layout.pages[0]?.height).toBeGreaterThan(layout.pages[0]?.width ?? 0);
    expectHardRules(layout, images, config());
  });

  it("chooses landscape when at least 80% of the batch is landscape", () => {
    const images = [
      ...Array.from({ length: 8 }, (_, index) => asset(`wide-${index}.jpg`, 2000, 1000)),
      asset("tall-a.jpg", 1000, 2000),
      asset("tall-b.jpg", 1000, 2000),
    ];
    const layout = calculateLayout(images, config());
    expect(layout.pages[0]?.width).toBeGreaterThan(layout.pages[0]?.height ?? 0);
    expectHardRules(layout, images, config());
  });

  it("is deterministic for a mixed batch", () => {
    const images = [...portraits(5, 800, 1200), ...Array.from({ length: 5 }, (_, i) => asset(`land-${i}.jpg`, 1600, 900))];
    const first = calculateLayout(images, config());
    const second = calculateLayout(images, config());
    expect(second).toEqual(first);
    expectHardRules(first, images, config());
  });

  it("does not share a row between an extreme banner and a normal scan", () => {
    const images = [asset("banner.jpg", 4000, 200), asset("scan.jpg", 2100, 2970)];
    const layout = calculateLayout(images, config());
    expectHardRules(layout, images, config());
    const bannerPage = layout.pages.findIndex((page) => page.items.some((item) => item.imageId === "banner.jpg"));
    const scanPage = layout.pages.findIndex((page) => page.items.some((item) => item.imageId === "scan.jpg"));
    const banner = items(layout).find((item) => item.imageId === "banner.jpg");
    const scan = items(layout).find((item) => item.imageId === "scan.jpg");
    const sameRow =
      bannerPage === scanPage && banner !== undefined && scan !== undefined && Math.abs(banner.y - scan.y) < 0.5;
    expect(sameRow).toBe(false);
  });

  it("separates neighbours by the configured gap and insets by the margin", () => {
    const images = portraits(2);
    const pdf = config({ margin: 12, gap: 8, orientation: "PORTRAIT" });
    const layout = calculateLayout(images, pdf);
    expectHardRules(layout, images, pdf);
    const [first, second] = layout.pages[0]?.items ?? [];
    expect(first?.x).toBeCloseTo(mmToPoints(12), 2);
    expect(second && first ? second.x - (first.x + first.width) : 0).toBeCloseTo(mmToPoints(8), 1);
  });

  it("keeps source order across rows and pages", () => {
    const images = portraits(12);
    const layout = calculateLayout(images, config({ orientation: "PORTRAIT" }));
    const order = items(layout).map((item) => item.imageId);
    expect(order).toEqual(images.map((image) => image.id));
  });
});
