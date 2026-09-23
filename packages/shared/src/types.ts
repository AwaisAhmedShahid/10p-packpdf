export type ImageOrientation = "portrait" | "landscape" | "square";

export type ImageStatus = "pending" | "processing" | "ready" | "error";

export interface ImageAsset {
  id: string;
  name: string;
  source: string;
  mimeType: string;
  fileSize: number;
  width: number;
  height: number;
  aspectRatio: number;
  orientation: ImageOrientation;
  status: ImageStatus;
  error?: string;
  exifOrientation?: number;
}

export type PaperSize = "A4" | "LETTER";

export type PageOrientation = "PORTRAIT" | "LANDSCAPE" | "AUTO";

export type PackingDensity = "BALANCED";

export type LayoutMode = "AUTO";

export type PdfQuality = "BALANCED";

export type Plan = "free" | "pro";

export interface PdfConfig {
  paper: PaperSize;
  orientation: PageOrientation;
  margin: number;
  gap: number;
  density: PackingDensity;
  layoutMode: LayoutMode;
  quality: PdfQuality;
  preserveAspectRatio: true;
  allowRotation: false;
  outputFileName: string;
}

export interface LayoutItem {
  imageId: string;
  x: number;
  y: number;
  width: number;
  height: number;
  rotation: number;
}

export interface PageLayout {
  pageNumber: number;
  width: number;
  height: number;
  items: LayoutItem[];
}

export interface DocumentLayout {
  pages: PageLayout[];
  totalImages: number;
  totalPages: number;
}

export interface RejectedFile {
  name: string;
  error: string;
}
