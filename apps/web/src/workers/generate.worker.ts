import { generatePdf } from "@packpdf/core";
import type { PdfConfig } from "@packpdf/shared";

interface StartMessage {
  files: { name: string; bytes: Uint8Array }[];
  config: PdfConfig;
}

self.onmessage = (event: MessageEvent<StartMessage>) => {
  void (async () => {
    try {
      const result = await generatePdf(event.data.files, event.data.config, {
        onProgress: (update) => {
          self.postMessage({ type: "progress", stage: update.stage, progress: update.progress });
        },
      });
      self.postMessage({
        type: "complete",
        pdf: result.pdf,
        totalPages: result.layout.totalPages,
        fileName: result.fileName,
      });
    } catch (error) {
      self.postMessage({
        type: "error",
        message: error instanceof Error ? error.message : "The PDF could not be created.",
      });
    }
  })();
};
