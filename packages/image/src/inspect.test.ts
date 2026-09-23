import { deflateSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import { inspectBatch, inspectImageBytes } from "@packpdf/image";

function crc32(buf: Buffer): number {
  let c = ~0;
  for (const byte of buf) {
    c ^= byte;
    for (let i = 0; i < 8; i += 1) {
      c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
    }
  }
  return ~c >>> 0;
}

function pngChunk(type: string, data: Buffer): Buffer {
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([length, body, crc]);
}

function encodePng(width: number, height: number): Uint8Array {
  const raw = Buffer.alloc((1 + width * 3) * height);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 2;
  const png = Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    pngChunk("IHDR", ihdr),
    pngChunk("IDAT", deflateSync(raw)),
    pngChunk("IEND", Buffer.alloc(0)),
  ]);
  return new Uint8Array(png);
}

function jpegWithExif(storedWidth: number, storedHeight: number, orientation: number): Uint8Array {
  const orientationValue = Buffer.from([
    0x49, 0x49, 0x2a, 0x00, 0x08, 0x00, 0x00, 0x00, 0x01, 0x00, 0x12, 0x01, 0x03, 0x00, 0x01, 0x00, 0x00,
    0x00, orientation & 0xff, (orientation >> 8) & 0xff, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00,
  ]);
  const exif = Buffer.concat([Buffer.from("Exif\0\0"), orientationValue]);
  const app1Length = Buffer.alloc(2);
  app1Length.writeUInt16BE(exif.length + 2);
  const sof = Buffer.from([
    0xff, 0xc0, 0x00, 0x0b, 0x08,
    (storedHeight >> 8) & 0xff, storedHeight & 0xff,
    (storedWidth >> 8) & 0xff, storedWidth & 0xff,
    0x01, 0x01, 0x11,
  ]);
  return new Uint8Array(Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe1]), app1Length, exif, sof, Buffer.from([0xff, 0xd9])]));
}

function webp(width: number, height: number): Uint8Array {
  const vp8x = Buffer.alloc(10);
  const w = width - 1;
  const h = height - 1;
  vp8x[4] = w & 255;
  vp8x[5] = (w >> 8) & 255;
  vp8x[6] = (w >> 16) & 255;
  vp8x[7] = h & 255;
  vp8x[8] = (h >> 8) & 255;
  vp8x[9] = (h >> 16) & 255;
  const size = Buffer.alloc(4);
  size.writeUInt32LE(10);
  const chunk = Buffer.concat([Buffer.from("VP8X"), size, vp8x]);
  const payload = Buffer.concat([Buffer.from("WEBP"), chunk]);
  const riffSize = Buffer.alloc(4);
  riffSize.writeUInt32LE(payload.length);
  return new Uint8Array(Buffer.concat([Buffer.from("RIFF"), riffSize, payload]));
}

describe("inspectImageBytes", () => {
  it("reads a PNG's dimensions, aspect ratio, and portrait orientation", () => {
    const asset = inspectImageBytes({ name: "invoice-001.png", bytes: encodePng(700, 1000) });
    expect(asset).toMatchObject({
      name: "invoice-001.png",
      mimeType: "image/png",
      width: 700,
      height: 1000,
      status: "ready",
      orientation: "portrait",
    });
    expect(asset.aspectRatio).toBeCloseTo(0.7, 5);
  });

  it("reads a WebP canvas size", () => {
    const asset = inspectImageBytes({ name: "scan.webp", bytes: webp(1200, 800) });
    expect(asset).toMatchObject({
      mimeType: "image/webp",
      width: 1200,
      height: 800,
      orientation: "landscape",
    });
  });

  it("applies EXIF orientation 6 by swapping the stored sides", () => {
    const asset = inspectImageBytes({
      name: "phone.jpg",
      bytes: jpegWithExif(100, 200, 6),
    });
    expect(asset).toMatchObject({
      mimeType: "image/jpeg",
      width: 200,
      height: 100,
      orientation: "landscape",
      exifOrientation: 6,
    });
  });

  it("keeps JPEG dimensions when EXIF orientation is 1", () => {
    const asset = inspectImageBytes({
      name: "upright.jpg",
      bytes: jpegWithExif(100, 200, 1),
    });
    expect(asset.width).toBe(100);
    expect(asset.height).toBe(200);
    expect(asset.orientation).toBe("portrait");
  });

  it("rejects a file that is not a supported image", () => {
    expect(() => inspectImageBytes({ name: "notes.txt", bytes: new Uint8Array([1, 2, 3, 4]) })).toThrow(
      /JPEG, PNG, or WebP/,
    );
  });

  it("rejects a truncated PNG", () => {
    const png = encodePng(10, 10);
    expect(() => inspectImageBytes({ name: "broken.png", bytes: png.slice(0, 12) })).toThrow(
      /could not be processed/,
    );
  });
});

describe("inspectBatch", () => {
  it("sorts ready files in natural filename order and keeps a bad file from failing the rest", () => {
    const result = inspectBatch([
      { name: "invoice-10.png", bytes: encodePng(10, 20) },
      { name: "notes.txt", bytes: new Uint8Array([9, 9, 9]) },
      { name: "invoice-2.png", bytes: encodePng(10, 30) },
      { name: "invoice-1.png", bytes: encodePng(30, 30) },
    ]);
    expect(result.ready.map((image) => image.name)).toEqual([
      "invoice-1.png",
      "invoice-2.png",
      "invoice-10.png",
    ]);
    expect(result.ready[0]?.orientation).toBe("square");
    expect(result.rejected).toEqual([
      { name: "notes.txt", error: expect.stringMatching(/JPEG, PNG, or WebP/) },
    ]);
  });
});
