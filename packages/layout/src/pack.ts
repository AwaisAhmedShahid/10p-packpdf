import {
  AUTO_ORIENTATION_RATIO,
  MAX_IMAGES_PER_ROW,
  MIN_SHORT_SIDE_MM,
  SCORE_WEIGHTS,
  mmToPoints,
  pageSize,
} from "@packpdf/config";
import { LayoutError, type DocumentLayout, type ImageAsset, type LayoutItem, type PageLayout, type PaperSize, type PdfConfig } from "@packpdf/shared";

interface RowPlacement {
  count: number;
  height: number;
  widths: number[];
  score: number;
}

function clamp01(value: number): number {
  if (value < 0) return 0;
  if (value > 1) return 1;
  return value;
}

function justify(
  images: readonly ImageAsset[],
  usableWidth: number,
  gap: number,
): { height: number; widths: number[] } | null {
  const sumRatio = images.reduce((sum, image) => sum + image.aspectRatio, 0);
  const gaps = gap * Math.max(0, images.length - 1);
  if (!(sumRatio > 0) || usableWidth - gaps <= 0) return null;
  const height = (usableWidth - gaps) / sumRatio;
  if (!(height > 0)) return null;
  return { height, widths: images.map((image) => height * image.aspectRatio) };
}

function scoreRow(usedWidth: number, usableWidth: number, count: number): number {
  const coverage = clamp01(usedWidth / usableWidth);
  const readability = 1;
  const density = count / MAX_IMAGES_PER_ROW;
  const whitespace = clamp01(usedWidth / usableWidth);
  return (
    coverage * SCORE_WEIGHTS.coverage +
    readability * SCORE_WEIGHTS.readability +
    density * SCORE_WEIGHTS.density +
    whitespace * SCORE_WEIGHTS.whitespace
  );
}

function fitsFloor(widths: readonly number[], height: number, floor: number): boolean {
  return widths.every((width) => width > 0 && height > 0 && Math.min(width, height) + 1e-4 >= floor);
}

function chooseRow(
  images: readonly ImageAsset[],
  start: number,
  usableWidth: number,
  maxHeight: number,
  gap: number,
  floor: number,
  pageEmpty: boolean,
): RowPlacement | null {
  const maxCount = Math.min(MAX_IMAGES_PER_ROW, images.length - start);
  let best: RowPlacement | null = null;

  for (let count = 1; count <= maxCount; count += 1) {
    const slice = images.slice(start, start + count);
    const row = justify(slice, usableWidth, gap);
    if (!row) continue;
    let height = row.height;
    let widths = row.widths;
    if (height > maxHeight + 0.01) {
      if (count > 1 || !pageEmpty) continue;
      const scale = maxHeight / height;
      height *= scale;
      widths = widths.map((width) => width * scale);
    }
    if (!fitsFloor(widths, height, floor)) continue;
    const usedWidth = widths.reduce((sum, width) => sum + width, 0) + gap * (count - 1);
    const score = scoreRow(usedWidth, usableWidth, count);
    if (!best || score > best.score) best = { count, height, widths, score };
  }

  if (best) return best;
  if (!pageEmpty) return null;

  const single = justify(images.slice(start, start + 1), usableWidth, gap);
  if (!single) return null;
  let height = single.height;
  let widths = single.widths;
  if (height > maxHeight) {
    const scale = maxHeight / height;
    height *= scale;
    widths = widths.map((width) => width * scale);
  }
  const width = widths[0];
  if (!(height > 0) || width === undefined || !(width > 0)) return null;
  return { count: 1, height, widths, score: 0 };
}

function packOrientation(
  images: readonly ImageAsset[],
  paper: PaperSize,
  orientation: "PORTRAIT" | "LANDSCAPE",
  pdf: PdfConfig,
): DocumentLayout {
  const page = pageSize(paper, orientation);
  const margin = mmToPoints(pdf.margin);
  const gap = mmToPoints(pdf.gap);
  const floor = mmToPoints(MIN_SHORT_SIDE_MM);
  const usableWidth = page.width - margin * 2;
  if (!(usableWidth > 0)) throw new LayoutError("The margin leaves no room on the page.");

  const pages: PageLayout[] = [];
  let index = 0;
  while (index < images.length) {
    const pageItems: LayoutItem[] = [];
    let y = margin;
    while (index < images.length) {
      const maxHeight = page.height - margin - y;
      if (maxHeight <= 0.5) break;
      const row = chooseRow(images, index, usableWidth, maxHeight, gap, floor, pageItems.length === 0);
      if (!row) break;
      let x = margin;
      for (let offset = 0; offset < row.count; offset += 1) {
        const image = images[index + offset];
        const width = row.widths[offset];
        if (!image || width === undefined) throw new LayoutError();
        pageItems.push({
          imageId: image.id,
          x,
          y,
          width,
          height: row.height,
          rotation: 0,
        });
        x += width + gap;
      }
      y += row.height + gap;
      index += row.count;
    }
    if (pageItems.length === 0) throw new LayoutError("An image could not be placed.");
    pages.push({
      pageNumber: pages.length + 1,
      width: page.width,
      height: page.height,
      items: pageItems,
    });
  }

  return { pages, totalImages: images.length, totalPages: pages.length };
}

function coveredFraction(layout: DocumentLayout): number {
  let imageArea = 0;
  let pageArea = 0;
  for (const page of layout.pages) {
    pageArea += page.width * page.height;
    for (const item of page.items) imageArea += item.width * item.height;
  }
  return pageArea === 0 ? 0 : imageArea / pageArea;
}

function resolveOrientation(images: readonly ImageAsset[], pdf: PdfConfig): "PORTRAIT" | "LANDSCAPE" {
  if (pdf.orientation === "PORTRAIT" || pdf.orientation === "LANDSCAPE") return pdf.orientation;
  const count = images.length;
  if (count === 0) return "PORTRAIT";
  const portraits = images.filter((image) => image.orientation === "portrait").length / count;
  const landscapes = images.filter((image) => image.orientation === "landscape").length / count;
  if (portraits >= AUTO_ORIENTATION_RATIO) return "PORTRAIT";
  if (landscapes >= AUTO_ORIENTATION_RATIO) return "LANDSCAPE";
  const portrait = packOrientation(images, pdf.paper, "PORTRAIT", pdf);
  const landscape = packOrientation(images, pdf.paper, "LANDSCAPE", pdf);
  if (portrait.totalPages !== landscape.totalPages) {
    return portrait.totalPages < landscape.totalPages ? "PORTRAIT" : "LANDSCAPE";
  }
  return coveredFraction(portrait) + 1e-6 >= coveredFraction(landscape) ? "PORTRAIT" : "LANDSCAPE";
}

export function calculateLayout(images: readonly ImageAsset[], pdf: PdfConfig): DocumentLayout {
  if (images.length === 0) return { pages: [], totalImages: 0, totalPages: 0 };
  for (const image of images) {
    if (!(image.width > 0) || !(image.height > 0) || !(image.aspectRatio > 0)) {
      throw new LayoutError("An image has no usable size.");
    }
  }
  const orientation = resolveOrientation(images, pdf);
  return packOrientation(images, pdf.paper, orientation, pdf);
}
