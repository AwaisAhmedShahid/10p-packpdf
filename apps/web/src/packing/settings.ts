import { DEFAULT_PDF_CONFIG } from "@packpdf/config";
import type { PageOrientation, PaperSize, PdfConfig } from "@packpdf/shared";
import { z } from "zod";

export const liveSettingsSchema = z.object({
  paper: z.enum(["A4", "LETTER"]),
  orientation: z.enum(["PORTRAIT", "LANDSCAPE", "AUTO"]),
  margin: z.number().min(0).max(40),
  gap: z.number().min(0).max(30),
  outputFileName: z.string().min(1).max(120),
});

export function withLiveSettings(
  current: PdfConfig,
  patch: Partial<z.infer<typeof liveSettingsSchema>>,
): PdfConfig | null {
  const next = liveSettingsSchema.safeParse({
    paper: patch.paper ?? current.paper,
    orientation: patch.orientation ?? current.orientation,
    margin: patch.margin ?? current.margin,
    gap: patch.gap ?? current.gap,
    outputFileName: patch.outputFileName ?? current.outputFileName,
  });
  if (!next.success) return null;
  return {
    ...DEFAULT_PDF_CONFIG,
    paper: next.data.paper as PaperSize,
    orientation: next.data.orientation as PageOrientation,
    margin: next.data.margin,
    gap: next.data.gap,
    outputFileName: next.data.outputFileName,
  };
}
