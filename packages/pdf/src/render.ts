import { PDFDocument } from "pdf-lib";
import { PdfGenerationError, type DocumentLayout } from "@packpdf/shared";
import { toPdfY } from "./geometry";

export interface PdfImageSource {
  id: string;
  bytes: Uint8Array;
  mimeType: string;
}

export async function renderPdf(layout: DocumentLayout, images: readonly PdfImageSource[]): Promise<Uint8Array> {
  const document = await PDFDocument.create();
  const embedded = new Map<string, Awaited<ReturnType<PDFDocument["embedPng"]>>>();

  for (const image of images) {
    try {
      if (image.mimeType === "image/png") {
        embedded.set(image.id, await document.embedPng(image.bytes));
      } else if (image.mimeType === "image/jpeg") {
        embedded.set(image.id, await document.embedJpg(image.bytes));
      } else {
        throw new PdfGenerationError("This image could not be placed in the PDF.");
      }
    } catch (error) {
      if (error instanceof PdfGenerationError) throw error;
      throw new PdfGenerationError("This image could not be placed in the PDF.");
    }
  }

  for (const pageLayout of layout.pages) {
    const page = document.addPage([pageLayout.width, pageLayout.height]);
    for (const item of pageLayout.items) {
      const image = embedded.get(item.imageId);
      if (!image) throw new PdfGenerationError("A placed image was missing from the PDF.");
      page.drawImage(image, {
        x: item.x,
        y: toPdfY(pageLayout.height, item.y, item.height),
        width: item.width,
        height: item.height,
      });
    }
  }

  return document.save();
}
