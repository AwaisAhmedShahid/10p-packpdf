import { deflateSync } from "node:zlib";
import { PDFDocument } from "pdf-lib";
import { describe, expect, it } from "vitest";
import { DEFAULT_PDF_CONFIG } from "@packpdf/config";
import { generatePdf } from "@packpdf/core";

function encodePng(width: number, height: number): Uint8Array {
  let c = ~0;
  const crc32 = (buf: Buffer) => {
    c = ~0;
    for (const byte of buf) {
      c ^= byte;
      for (let i = 0; i < 8; i += 1) c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
    }
    return ~c >>> 0;
  };
  const raw = Buffer.alloc((1 + width * 3) * height);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 2;
  const chunk = (type: string, data: Buffer) => {
    const length = Buffer.alloc(4);
    length.writeUInt32BE(data.length);
    const body = Buffer.concat([Buffer.from(type), data]);
    const crc = Buffer.alloc(4);
    crc.writeUInt32BE(crc32(body));
    return Buffer.concat([length, body, crc]);
  };
  return new Uint8Array(
    Buffer.concat([
      Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
      chunk("IHDR", ihdr),
      chunk("IDAT", deflateSync(raw)),
      chunk("IEND", Buffer.alloc(0)),
    ]),
  );
}

describe("generatePdf", () => {
  it("analyzes, lays out, and renders one PDF, skipping a bad file", async () => {
    const stages: string[] = [];
    const result = await generatePdf(
      [
        { name: "invoice-10.png", bytes: encodePng(80, 120) },
        { name: "notes.txt", bytes: new Uint8Array([1, 2, 3]) },
        { name: "invoice-2.png", bytes: encodePng(90, 120) },
      ],
      { ...DEFAULT_PDF_CONFIG, outputFileName: "../invoices.pdf" },
      { onProgress: (update) => stages.push(update.stage) },
    );

    const document = await PDFDocument.load(result.pdf);
    expect(document.getPageCount()).toBe(result.layout.totalPages);
    expect(result.layout.totalImages).toBe(2);
    expect(result.layout.pages.flatMap((page) => page.items.map((item) => item.imageId))).toEqual([
      expect.stringContaining("invoice-2.png"),
      expect.stringContaining("invoice-10.png"),
    ]);
    expect(result.rejected).toEqual([{ name: "notes.txt", error: expect.stringMatching(/JPEG, PNG, or WebP/) }]);
    expect(result.fileName).toBe("invoices.pdf");
    expect(stages).toEqual(["analysis", "layout", "render"]);
  });
});
