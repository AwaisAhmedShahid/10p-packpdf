import type { PaperSize, PdfConfig } from "@packpdf/shared";

export const PAPER_SIZES = {
  A4: { width: 595.28, height: 841.89 },
  LETTER: { width: 612, height: 792 },
} as const;

export const MIN_SHORT_SIDE_MM = 50;
export const AUTO_ORIENTATION_RATIO = 0.8;
export const DEFAULT_DPI = 150;
export const DEFAULT_MAX_IMAGES_PER_JOB = 100;
export const MAX_CONFIGURABLE_IMAGES_PER_JOB = 500;
export const MAX_IMAGES_PER_ROW = 4;

export const SCORE_WEIGHTS = {
  coverage: 0.4,
  readability: 0.35,
  density: 0.15,
  whitespace: 0.1,
} as const;

export const DEFAULT_PDF_CONFIG: PdfConfig = {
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
};

export function mmToPoints(mm: number): number {
  return (mm * 72) / 25.4;
}

export function pageSize(
  paper: PaperSize,
  orientation: "PORTRAIT" | "LANDSCAPE",
): { width: number; height: number } {
  const size = PAPER_SIZES[paper];
  if (orientation === "LANDSCAPE") {
    return { width: size.height, height: size.width };
  }
  return { width: size.width, height: size.height };
}
