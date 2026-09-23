import { inspectImageBytes, sortByNaturalName } from "@packpdf/image";
import { calculateLayout } from "@packpdf/layout";
import { renderPdf, type PdfImageSource } from "@packpdf/pdf";
import {
  sanitizePdfFileName,
  type DocumentLayout,
  type ImageAsset,
  type PdfConfig,
  type RejectedFile,
} from "@packpdf/shared";

export interface PipelineFile {
  name: string;
  bytes: Uint8Array;
}

export interface PipelineProgress {
  stage: "analysis" | "layout" | "render";
  progress: number;
}

export interface GeneratePdfResult {
  pdf: Uint8Array;
  layout: DocumentLayout;
  rejected: RejectedFile[];
  fileName: string;
}

export async function generatePdf(
  files: readonly PipelineFile[],
  config: PdfConfig,
  options?: { onProgress?: (update: PipelineProgress) => void },
): Promise<GeneratePdfResult> {
  const report = options?.onProgress ?? (() => undefined);
  report({ stage: "analysis", progress: 0.3 });

  const ready: ImageAsset[] = [];
  const rejected: RejectedFile[] = [];
  const sources = new Map<string, PdfImageSource>();

  files.forEach((file, index) => {
    try {
      const asset = inspectImageBytes({ name: file.name, bytes: file.bytes, id: `${file.name}:${index}` });
      ready.push(asset);
      sources.set(asset.id, { id: asset.id, bytes: file.bytes, mimeType: asset.mimeType });
    } catch (error) {
      rejected.push({
        name: file.name,
        error: error instanceof Error ? error.message : "This image could not be processed.",
      });
    }
  });

  const ordered = sortByNaturalName(ready);
  report({ stage: "layout", progress: 0.6 });
  const layout = calculateLayout(ordered, config);

  report({ stage: "render", progress: 0.9 });
  const images: PdfImageSource[] = [];
  for (const asset of ordered) {
    const source = sources.get(asset.id);
    if (!source) throw new Error("A readable image lost its bytes before the PDF was written.");
    images.push(source);
  }
  const pdf = await renderPdf(layout, images);
  return {
    pdf,
    layout,
    rejected,
    fileName: sanitizePdfFileName(config.outputFileName),
  };
}
