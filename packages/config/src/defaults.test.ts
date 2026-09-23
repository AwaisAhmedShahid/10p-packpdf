import { describe, expect, it } from "vitest";
import {
  AUTO_ORIENTATION_RATIO,
  DEFAULT_DPI,
  DEFAULT_PDF_CONFIG,
  MIN_SHORT_SIDE_MM,
  PAPER_SIZES,
  SCORE_WEIGHTS,
  evaluateCap,
  mmToPoints,
  pageSize,
} from "@packpdf/config";

describe("millimetres to points", () => {
  it("converts 25.4 mm to 72 points", () => {
    expect(mmToPoints(25.4)).toBeCloseTo(72, 8);
  });

  it("converts the default margin with points = mm × 72 / 25.4", () => {
    expect(mmToPoints(5)).toBeCloseTo((5 * 72) / 25.4, 8);
    expect(mmToPoints(3)).toBeCloseTo((3 * 72) / 25.4, 8);
  });
});

describe("paper", () => {
  it("stores A4 and Letter in points", () => {
    expect(PAPER_SIZES.A4).toEqual({ width: 595.28, height: 841.89 });
    expect(PAPER_SIZES.LETTER).toEqual({ width: 612, height: 792 });
  });

  it("swaps the sides for landscape", () => {
    expect(pageSize("A4", "PORTRAIT")).toEqual(PAPER_SIZES.A4);
    expect(pageSize("LETTER", "LANDSCAPE")).toEqual({ width: 792, height: 612 });
  });
});

describe("defaults", () => {
  it("matches the product defaults", () => {
    expect(DEFAULT_PDF_CONFIG).toEqual({
      paper: "A4",
      orientation: "AUTO",
      margin: 5,
      gap: 3,
      density: "BALANCED",
      layoutMode: "AUTO",
      quality: "BALANCED",
      preserveAspectRatio: true,
      allowRotation: false,
      outputFileName: "invoices.pdf",
    });
  });

  it("keeps the 50 mm floor, 80% rule, and 150 DPI in one file", () => {
    expect(MIN_SHORT_SIDE_MM).toBe(50);
    expect(AUTO_ORIENTATION_RATIO).toBe(0.8);
    expect(DEFAULT_DPI).toBe(150);
  });

  it("uses the documented score weights", () => {
    expect(SCORE_WEIGHTS).toEqual({
      coverage: 0.4,
      readability: 0.35,
      density: 0.15,
      whitespace: 0.1,
    });
  });
});

describe("image caps", () => {
  it("allows 10 images on the free plan and refuses 11", () => {
    expect(evaluateCap(10, "free")).toEqual({ allowed: true, limit: 10, plan: "free" });
    expect(evaluateCap(11, "free")).toEqual({
      allowed: false,
      limit: 10,
      plan: "free",
      readyCount: 11,
    });
  });

  it("allows 100 images on Pro and refuses 101", () => {
    expect(evaluateCap(100, "pro")).toEqual({ allowed: true, limit: 100, plan: "pro" });
    expect(evaluateCap(101, "pro")).toEqual({
      allowed: false,
      limit: 100,
      plan: "pro",
      readyCount: 101,
    });
  });
});
