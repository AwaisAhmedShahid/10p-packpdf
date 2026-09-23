import { DEFAULT_DPI } from "@packpdf/config";

export function toPdfY(pageHeight: number, y: number, height: number): number {
  return pageHeight - y - height;
}

export function targetPixels(
  widthPt: number,
  heightPt: number,
  sourceWidth: number,
  sourceHeight: number,
  dpi = DEFAULT_DPI,
): { width: number; height: number } {
  const wantedWidth = Math.max(1, Math.round((widthPt / 72) * dpi));
  const wantedHeight = Math.max(1, Math.round((heightPt / 72) * dpi));
  return {
    width: Math.min(sourceWidth, wantedWidth),
    height: Math.min(sourceHeight, wantedHeight),
  };
}
