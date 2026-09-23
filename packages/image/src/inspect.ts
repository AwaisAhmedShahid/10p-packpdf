import { InvalidImageError, UnsupportedImageError, type ImageAsset, type ImageOrientation } from "@packpdf/shared";
import { sortByNaturalName } from "./order";

export interface ImageBytesInput {
  name: string;
  bytes: Uint8Array;
  id?: string;
  fileSize?: number;
}

export interface InspectedBatch {
  ready: ImageAsset[];
  rejected: { name: string; error: string }[];
}

function byteAt(bytes: Uint8Array, index: number): number {
  const value = bytes[index];
  if (value === undefined) throw new InvalidImageError();
  return value;
}

function readU16(bytes: Uint8Array, index: number, littleEndian: boolean): number {
  const lo = littleEndian ? byteAt(bytes, index) : byteAt(bytes, index + 1);
  const hi = littleEndian ? byteAt(bytes, index + 1) : byteAt(bytes, index);
  return (hi << 8) | lo;
}

function readU32(bytes: Uint8Array, index: number, littleEndian: boolean): number {
  const b0 = byteAt(bytes, index);
  const b1 = byteAt(bytes, index + 1);
  const b2 = byteAt(bytes, index + 2);
  const b3 = byteAt(bytes, index + 3);
  if (littleEndian) return (b0 | (b1 << 8) | (b2 << 16) | (b3 << 24)) >>> 0;
  return ((b0 << 24) | (b1 << 16) | (b2 << 8) | b3) >>> 0;
}

function ascii(bytes: Uint8Array, index: number, length: number): string {
  let text = "";
  for (let i = 0; i < length; i += 1) text += String.fromCharCode(byteAt(bytes, index + i));
  return text;
}

function orientationOf(width: number, height: number): ImageOrientation {
  if (width === height) return "square";
  return height > width ? "portrait" : "landscape";
}

function applyExif(width: number, height: number, orientation: number): { width: number; height: number } {
  if (orientation >= 5 && orientation <= 8) return { width: height, height: width };
  return { width, height };
}

function readExifOrientation(payload: Uint8Array): number | undefined {
  if (payload.length < 14 || ascii(payload, 0, 6) !== "Exif\0\0") return undefined;
  const tiff = 6;
  const order = ascii(payload, tiff, 2);
  const littleEndian = order === "II";
  if (!littleEndian && order !== "MM") return undefined;
  const ifdOffset = readU32(payload, tiff + 4, littleEndian);
  const ifd = tiff + ifdOffset;
  const count = readU16(payload, ifd, littleEndian);
  for (let entry = 0; entry < count; entry += 1) {
    const start = ifd + 2 + entry * 12;
    const tag = readU16(payload, start, littleEndian);
    if (tag !== 0x0112) continue;
    return readU16(payload, start + 8, littleEndian);
  }
  return undefined;
}

function parsePng(bytes: Uint8Array): { width: number; height: number } {
  let offset = 8;
  while (offset + 8 <= bytes.length) {
    const length = readU32(bytes, offset, false);
    const type = ascii(bytes, offset + 4, 4);
    if (type === "IHDR") {
      return {
        width: readU32(bytes, offset + 8, false),
        height: readU32(bytes, offset + 12, false),
      };
    }
    offset += 12 + length;
  }
  throw new InvalidImageError();
}

function parseJpeg(bytes: Uint8Array): { width: number; height: number; exifOrientation: number } {
  let offset = 2;
  let exifOrientation = 1;
  let width = 0;
  let height = 0;
  while (offset + 3 < bytes.length) {
    if (byteAt(bytes, offset) !== 0xff) break;
    const marker = byteAt(bytes, offset + 1);
    if (marker === 0xd9 || marker === 0xda) break;
    if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd8)) {
      offset += 2;
      continue;
    }
    const length = readU16(bytes, offset + 2, false);
    if (length < 2 || offset + 2 + length > bytes.length) throw new InvalidImageError();
    if (marker === 0xe1) {
      const payload = bytes.subarray(offset + 4, offset + 2 + length);
      exifOrientation = readExifOrientation(payload) ?? exifOrientation;
    }
    const isStartOfFrame =
      (marker >= 0xc0 && marker <= 0xc3) || (marker >= 0xc5 && marker <= 0xc7) || (marker >= 0xc9 && marker <= 0xcb);
    if (isStartOfFrame) {
      height = readU16(bytes, offset + 5, false);
      width = readU16(bytes, offset + 7, false);
    }
    offset += 2 + length;
  }
  if (width < 1 || height < 1) throw new InvalidImageError();
  return { width, height, exifOrientation };
}

function parseWebp(bytes: Uint8Array): { width: number; height: number } {
  if (ascii(bytes, 0, 4) !== "RIFF" || ascii(bytes, 8, 4) !== "WEBP") throw new InvalidImageError();
  let offset = 12;
  while (offset + 8 <= bytes.length) {
    const tag = ascii(bytes, offset, 4);
    const size = readU32(bytes, offset + 4, true);
    const data = offset + 8;
    if (tag === "VP8X" && size >= 10) {
      const width = 1 + (byteAt(bytes, data + 4) | (byteAt(bytes, data + 5) << 8) | (byteAt(bytes, data + 6) << 16));
      const height = 1 + (byteAt(bytes, data + 7) | (byteAt(bytes, data + 8) << 8) | (byteAt(bytes, data + 9) << 16));
      return { width, height };
    }
    if (tag === "VP8 " && size >= 10) {
      const width = (byteAt(bytes, data + 6) | (byteAt(bytes, data + 7) << 8)) & 0x3fff;
      const height = (byteAt(bytes, data + 8) | (byteAt(bytes, data + 9) << 8)) & 0x3fff;
      return { width, height };
    }
    if (tag === "VP8L" && size >= 5 && byteAt(bytes, data) === 0x2f) {
      const b0 = byteAt(bytes, data + 1);
      const b1 = byteAt(bytes, data + 2);
      const b2 = byteAt(bytes, data + 3);
      const b3 = byteAt(bytes, data + 4);
      const width = 1 + (((b1 & 0x3f) << 8) | b0);
      const height = 1 + (((b3 & 0x0f) << 10) | (b2 << 2) | ((b1 & 0xc0) >> 6));
      return { width, height };
    }
    offset = data + size + (size % 2);
  }
  throw new InvalidImageError();
}

function isPng(bytes: Uint8Array): boolean {
  return bytes.length >= 8 && ascii(bytes, 0, 8) === "\x89PNG\r\n\x1a\n";
}

function isJpeg(bytes: Uint8Array): boolean {
  return bytes.length >= 2 && byteAt(bytes, 0) === 0xff && byteAt(bytes, 1) === 0xd8;
}

function isWebp(bytes: Uint8Array): boolean {
  return bytes.length >= 12 && ascii(bytes, 0, 4) === "RIFF" && ascii(bytes, 8, 4) === "WEBP";
}

export function inspectImageBytes(input: ImageBytesInput): ImageAsset {
  const { name, bytes } = input;
  let width = 0;
  let height = 0;
  let mimeType = "";
  let exifOrientation: number | undefined;

  try {
    if (isPng(bytes)) {
      const parsed = parsePng(bytes);
      width = parsed.width;
      height = parsed.height;
      mimeType = "image/png";
    } else if (isJpeg(bytes)) {
      const parsed = parseJpeg(bytes);
      const oriented = applyExif(parsed.width, parsed.height, parsed.exifOrientation);
      width = oriented.width;
      height = oriented.height;
      mimeType = "image/jpeg";
      exifOrientation = parsed.exifOrientation;
    } else if (isWebp(bytes)) {
      const parsed = parseWebp(bytes);
      width = parsed.width;
      height = parsed.height;
      mimeType = "image/webp";
    } else {
      throw new UnsupportedImageError();
    }
  } catch (error) {
    if (error instanceof UnsupportedImageError || error instanceof InvalidImageError) throw error;
    throw new InvalidImageError();
  }

  if (width < 1 || height < 1) throw new InvalidImageError();

  return {
    id: input.id ?? name,
    name,
    source: "local",
    mimeType,
    fileSize: input.fileSize ?? bytes.byteLength,
    width,
    height,
    aspectRatio: width / height,
    orientation: orientationOf(width, height),
    status: "ready",
    ...(exifOrientation === undefined ? {} : { exifOrientation }),
  };
}

export function inspectBatch(files: readonly ImageBytesInput[]): InspectedBatch {
  const ready: ImageAsset[] = [];
  const rejected: { name: string; error: string }[] = [];
  files.forEach((file, index) => {
    try {
      ready.push(inspectImageBytes({ ...file, id: file.id ?? `${file.name}:${index}` }));
    } catch (error) {
      rejected.push({
        name: file.name,
        error: error instanceof Error ? error.message : "This image could not be processed.",
      });
    }
  });
  return { ready: sortByNaturalName(ready), rejected };
}
