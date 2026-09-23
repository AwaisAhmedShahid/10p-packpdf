import { readFileSync } from "node:fs";
import { deflateSync } from "node:zlib";
import { PDFDocument } from "pdf-lib";
import { describe, expect, it } from "vitest";
import type { DocumentLayout } from "@packpdf/shared";
import { renderPdf, targetPixels, toPdfY } from "@packpdf/pdf";

function crc32(buf: Buffer): number {
  let c = ~0;
  for (const byte of buf) {
    c ^= byte;
    for (let i = 0; i < 8; i += 1) c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
  }
  return ~c >>> 0;
}

function encodePng(width: number, height: number): Uint8Array {
  const raw = Buffer.alloc((1 + width * 3) * height);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 2;
  const body = (type: string, data: Buffer) => {
    const length = Buffer.alloc(4);
    length.writeUInt32BE(data.length);
    const chunk = Buffer.concat([Buffer.from(type), data]);
    const crc = Buffer.alloc(4);
    crc.writeUInt32BE(crc32(chunk));
    return Buffer.concat([length, chunk, crc]);
  };
  return new Uint8Array(
    Buffer.concat([
      Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
      body("IHDR", ihdr),
      body("IDAT", deflateSync(raw)),
      body("IEND", Buffer.alloc(0)),
    ]),
  );
}

const layout: DocumentLayout = {
  totalImages: 2,
  totalPages: 2,
  pages: [
    {
      pageNumber: 1,
      width: 400,
      height: 500,
      items: [{ imageId: "a", x: 40, y: 30, width: 120, height: 80, rotation: 0 }],
    },
    {
      pageNumber: 2,
      width: 400,
      height: 500,
      items: [{ imageId: "b", x: 10, y: 10, width: 50, height: 70, rotation: 0 }],
    },
  ],
};

describe("pdf writer", () => {
  it("translates a top-left layout into a bottom-left PDF origin", () => {
    expect(toPdfY(500, 30, 80)).toBe(390);
  });

  it("scales a 6000×8000 original down to about 150 DPI for the space it occupies", () => {
    expect(targetPixels(288, 384, 6000, 8000, 150)).toEqual({ width: 600, height: 800 });
  });

  it("does not upscale a small source", () => {
    expect(targetPixels(288, 384, 100, 80, 150)).toEqual({ width: 100, height: 80 });
  });

  it("opens a PDF whose pages match the layout it was given", async () => {
    const bytes = await renderPdf(layout, [
      { id: "a", bytes: encodePng(20, 20), mimeType: "image/png" },
      { id: "b", bytes: encodePng(10, 14), mimeType: "image/png" },
    ]);
    const document = await PDFDocument.load(bytes);
    expect(document.getPageCount()).toBe(2);
    expect(document.getPage(0).getSize()).toEqual({ width: 400, height: 500 });
    expect(document.getPage(1).getSize()).toEqual({ width: 400, height: 500 });
  });

  it("does not choose positions", () => {
    const source = readFileSync(new URL("./render.ts", import.meta.url), "utf8");
    expect(source).not.toContain("@packpdf/layout");
    expect(source).not.toContain("calculateLayout");
  });
});
