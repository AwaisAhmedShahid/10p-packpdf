import { DEFAULT_PDF_CONFIG } from "@packpdf/config";
import { getAuthConfig } from "@/auth/config";
import { makeThumbnail } from "@packpdf/image/browser";
import { inspectImageBytes, sortByNaturalName } from "@packpdf/image";
import { sanitizePdfFileName, type ImageAsset, type PdfConfig } from "@packpdf/shared";
import { create } from "zustand";
import { capNotice } from "./cap";
import { withLiveSettings } from "./settings";

export interface ListedFile {
  id: string;
  name: string;
  status: "ready" | "error";
  error?: string;
  thumbnailUrl?: string;
  asset?: ImageAsset;
}

export interface PdfResult {
  url: string;
  pages: number;
  bytes: number;
  fileName: string;
}

interface PackState {
  files: ListedFile[];
  config: PdfConfig;
  maxImages: number;
  nameTouched: boolean;
  phase: "idle" | "working" | "done";
  stage: string;
  progress: number;
  result: PdfResult | null;
  notice: string | null;
  setMaxImages: (limit: number) => void;
  addFiles: (incoming: File[], folderName?: string) => Promise<void>;
  removeFile: (id: string) => void;
  removeFailed: () => void;
  clearAll: () => void;
  updateSettings: (
    patch: Partial<Pick<PdfConfig, "paper" | "orientation" | "margin" | "gap" | "outputFileName">>,
  ) => void;
  generate: () => Promise<void>;
  cancelGenerate: () => void;
  createAnother: () => void;
}

const originals = new Map<string, File>();
let activeWorker: Worker | null = null;
let activeResolve: (() => void) | null = null;

function revokeResult(result: PdfResult | null): void {
  if (result) URL.revokeObjectURL(result.url);
}

function revokeAllThumbnails(files: readonly ListedFile[]): void {
  for (const file of files) {
    if (file.thumbnailUrl) URL.revokeObjectURL(file.thumbnailUrl);
  }
}

function terminateActiveWorker(): void {
  if (activeWorker) {
    activeWorker.terminate();
    activeWorker = null;
  }
  if (activeResolve) {
    const done = activeResolve;
    activeResolve = null;
    done();
  }
}

export const usePackStore = create<PackState>((set, get) => ({
  files: [],
  config: { ...DEFAULT_PDF_CONFIG },
  maxImages: getAuthConfig().maxImagesPerJob,
  nameTouched: false,
  phase: "idle",
  stage: "",
  progress: 0,
  result: null,
  notice: null,

  setMaxImages: (limit) => {
    const readyCount = get().files.filter((file) => file.status === "ready").length;
    set({ maxImages: limit, notice: capNotice(readyCount, limit) });
  },

  addFiles: async (incoming, folderName) => {
    const listed: ListedFile[] = [];
    for (const file of incoming) {
      const id = crypto.randomUUID();
      const bytes = new Uint8Array(await file.arrayBuffer());
      try {
        const asset = inspectImageBytes({ name: file.name, bytes, id, fileSize: file.size });
        let thumbnailUrl: string | undefined;
        try {
          thumbnailUrl = await makeThumbnail(file);
        } catch {
          thumbnailUrl = undefined;
        }
        originals.set(id, file);
        listed.push({ id, name: file.name, status: "ready", thumbnailUrl, asset });
      } catch (error) {
        listed.push({
          id,
          name: file.name,
          status: "error",
          error: error instanceof Error ? error.message : "This image could not be processed.",
        });
      }
    }

    const files = sortByNaturalName([...get().files, ...listed]);
    const config = { ...get().config };
    if (folderName && !get().nameTouched) {
      config.outputFileName = sanitizePdfFileName(folderName);
    }
    const readyCount = files.filter((file) => file.status === "ready").length;
    set({
      files,
      config,
      notice: capNotice(readyCount, get().maxImages),
      phase: get().phase === "done" ? "idle" : get().phase,
    });
  },

  removeFile: (id) => {
    const current = get().files.find((file) => file.id === id);
    if (current?.thumbnailUrl) URL.revokeObjectURL(current.thumbnailUrl);
    originals.delete(id);
    const files = get().files.filter((file) => file.id !== id);
    const readyCount = files.filter((file) => file.status === "ready").length;
    set({
      files,
      notice: capNotice(readyCount, get().maxImages),
      phase: get().phase === "done" ? "idle" : get().phase,
    });
  },

  removeFailed: () => {
    const files = get().files.filter((file) => {
      if (file.status === "error") {
        if (file.thumbnailUrl) URL.revokeObjectURL(file.thumbnailUrl);
        originals.delete(file.id);
        return false;
      }
      return true;
    });
    const readyCount = files.filter((file) => file.status === "ready").length;
    set({ files, notice: capNotice(readyCount, get().maxImages) });
  },

  clearAll: () => {
    terminateActiveWorker();
    revokeAllThumbnails(get().files);
    revokeResult(get().result);
    originals.clear();
    set({
      files: [],
      phase: "idle",
      stage: "",
      progress: 0,
      result: null,
      notice: null,
    });
  },

  updateSettings: (patch) => {
    const next = withLiveSettings(get().config, patch);
    if (!next) return;
    set({
      config: next,
      nameTouched: patch.outputFileName !== undefined ? true : get().nameTouched,
    });
  },

  generate: async () => {
    const { files, maxImages, config, phase } = get();
    if (phase === "working") return;
    const ready = files.filter((file) => file.status === "ready" && file.asset);
    const notice = capNotice(ready.length, maxImages);
    if (notice) {
      set({ notice, phase: "idle" });
      return;
    }
    if (ready.length === 0) {
      set({ notice: "None of these files could be read. Add a JPEG, PNG, or WebP image.", phase: "idle" });
      return;
    }

    revokeResult(get().result);
    set({ phase: "working", stage: "Analyzing images…", progress: 0.1, result: null, notice: null });

    const payload: { name: string; bytes: Uint8Array }[] = [];
    for (const file of ready) {
      const original = originals.get(file.id);
      if (!original) continue;
      payload.push({ name: file.name, bytes: new Uint8Array(await original.arrayBuffer()) });
    }

    await new Promise<void>((resolve) => {
      const worker = new Worker(new URL("../workers/generate.worker.ts", import.meta.url), { type: "module" });
      activeWorker = worker;
      activeResolve = resolve;

      const finish = () => {
        if (activeWorker === worker) {
          activeWorker = null;
          activeResolve = null;
        }
        worker.terminate();
        resolve();
      };

      worker.onmessage = (
        event: MessageEvent<{
          type: string;
          stage?: string;
          progress?: number;
          pdf?: Uint8Array;
          totalPages?: number;
          fileName?: string;
          message?: string;
        }>,
      ) => {
        const data = event.data;
        if (data.type === "progress") {
          const stage =
            data.stage === "layout"
              ? "Calculating layout…"
              : data.stage === "render"
                ? "Generating PDF…"
                : "Analyzing images…";
          set({ stage, progress: data.progress ?? 0 });
          return;
        }
        if (data.type === "complete" && data.pdf) {
          const pdfBytes = new Uint8Array(data.pdf);
          const blob = new Blob([pdfBytes.buffer], { type: "application/pdf" });
          set({
            phase: "done",
            stage: "PDF generated",
            progress: 1,
            result: {
              url: URL.createObjectURL(blob),
              pages: data.totalPages ?? 0,
              bytes: data.pdf.byteLength,
              fileName: data.fileName ?? sanitizePdfFileName(config.outputFileName),
            },
          });
          finish();
          return;
        }
        set({ phase: "idle", notice: data.message ?? "The PDF could not be created.", progress: 0 });
        finish();
      };

      worker.onerror = () => {
        set({ phase: "idle", notice: "The PDF could not be created.", progress: 0 });
        finish();
      };

      worker.postMessage({ files: payload, config });
    });
  },

  cancelGenerate: () => {
    if (get().phase !== "working") return;
    terminateActiveWorker();
    set({
      phase: "idle",
      stage: "",
      progress: 0,
      notice: "PDF generation cancelled.",
    });
  },

  createAnother: () => {
    if (get().phase === "working" && !window.confirm("A PDF is still being created. Start over?")) return;
    terminateActiveWorker();
    revokeAllThumbnails(get().files);
    revokeResult(get().result);
    originals.clear();
    set({
      files: [],
      config: { ...DEFAULT_PDF_CONFIG },
      nameTouched: false,
      phase: "idle",
      stage: "",
      progress: 0,
      result: null,
      notice: null,
    });
  },
}));
