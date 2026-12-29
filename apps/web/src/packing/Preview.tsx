import { Button } from "@/components/ui/button";
import { calculateLayout } from "@packpdf/layout";
import type { PageLayout, PdfConfig } from "@packpdf/shared";
import { ChevronLeft, ChevronRight, FileImage, Maximize2, X } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import type { ListedFile } from "./store";

function PageCanvas({
  page,
  thumbs,
  maxWidthClass,
}: {
  page: PageLayout;
  thumbs: Map<string, string>;
  maxWidthClass: string;
}) {
  return (
    <div
      className={`mx-auto w-full ${maxWidthClass} rounded-sm bg-white shadow-md ring-1 ring-black/10`}
      style={{ aspectRatio: `${page.width} / ${page.height}` }}
    >
      <div className="relative h-full w-full">
        {page.items.map((item) => {
          const src = thumbs.get(item.imageId);
          return (
            <div
              key={item.imageId}
              className="absolute overflow-hidden bg-slate-100"
              style={{
                left: `${(item.x / page.width) * 100}%`,
                top: `${(item.y / page.height) * 100}%`,
                width: `${(item.width / page.width) * 100}%`,
                height: `${(item.height / page.height) * 100}%`,
              }}
            >
              {src ? <img src={src} alt="" className="h-full w-full object-contain" /> : null}
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function Preview({ files, config }: { files: ListedFile[]; config: PdfConfig }) {
  const ready = useMemo(() => files.flatMap((file) => (file.asset ? [file.asset] : [])), [files]);
  const thumbs = useMemo(() => {
    const map = new Map<string, string>();
    for (const file of files) {
      if (file.asset && file.thumbnailUrl) map.set(file.asset.id, file.thumbnailUrl);
    }
    return map;
  }, [files]);

  const layout = useMemo(() => {
    if (ready.length === 0) return null;
    try {
      return { pages: calculateLayout(ready, config), error: "" };
    } catch {
      return { pages: null, error: "Those settings leave no room on the page." };
    }
  }, [ready, config]);

  const [pageIndex, setPageIndex] = useState(0);
  const [zoomed, setZoomed] = useState(false);

  const pageCount = layout?.pages?.totalPages ?? 0;
  const safeIndex = pageCount === 0 ? 0 : Math.min(pageIndex, pageCount - 1);
  const page = layout?.pages?.pages[safeIndex];

  useEffect(() => {
    if (!zoomed) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setZoomed(false);
      if (event.key === "ArrowLeft") setPageIndex((current) => Math.max(0, Math.min(current, pageCount - 1) - 1));
      if (event.key === "ArrowRight")
        setPageIndex((current) => Math.min(pageCount - 1, Math.min(current, pageCount - 1) + 1));
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [pageCount, zoomed]);

  if (ready.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border bg-surface-muted/50 px-4 py-10 text-center">
        <FileImage className="h-8 w-8 text-foreground-muted/60" aria-hidden="true" />
        <p className="mt-2.5 text-sm font-medium text-foreground">Live page preview</p>
        <p className="mt-1 text-xs text-foreground-muted">Add a readable image to see how pages will be packed.</p>
      </div>
    );
  }

  if (layout?.error) {
    return (
      <p role="alert" className="rounded-xl border border-danger/30 bg-danger-soft px-3.5 py-3 text-sm text-danger">
        {layout.error}
      </p>
    );
  }

  if (!page) return null;

  const orientationLabel = page.width > page.height ? "Landscape" : "Portrait";
  const paperLabel = config.paper === "LETTER" ? "Letter" : "A4";

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-2">
          <span className="font-semibold text-foreground">
            Page {safeIndex + 1} of {pageCount}
          </span>
          <span className="rounded-md bg-surface-muted px-2 py-0.5 text-[11px] text-foreground-muted">
            {paperLabel} · {orientationLabel}
          </span>
        </div>
        <div className="flex items-center gap-1.5">
          <Button
            type="button"
            variant="outline"
            size="sm"
            aria-label="Previous page"
            onClick={() => setPageIndex((current) => Math.max(0, Math.min(current, pageCount - 1) - 1))}
            disabled={safeIndex === 0}
          >
            <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="sr-only sm:not-sr-only">Prev</span>
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            aria-label="Next page"
            onClick={() => setPageIndex((current) => Math.min(pageCount - 1, Math.min(current, pageCount - 1) + 1))}
            disabled={safeIndex >= pageCount - 1}
          >
            <span className="sr-only sm:not-sr-only">Next</span>
            <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="h-8 w-8"
            aria-label="Zoom preview"
            title="Inspect full-size preview"
            onClick={() => setZoomed(true)}
          >
            <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
          </Button>
        </div>
      </div>

      <div className="rounded-xl border border-border bg-surface-muted/80 p-4">
        <PageCanvas page={page} thumbs={thumbs} maxWidthClass="max-w-[270px]" />
      </div>

      {zoomed ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Page ${safeIndex + 1} preview`}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
          onClick={() => setZoomed(false)}
        >
          <div
            className="flex max-h-[92vh] w-full max-w-2xl flex-col rounded-2xl border border-border bg-surface p-4 shadow-xl sm:p-5"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="mb-3 flex items-center justify-between gap-3">
              <div>
                <p className="text-sm font-semibold text-foreground">
                  Page {safeIndex + 1} of {pageCount}
                </p>
                <p className="text-xs text-foreground-muted">
                  {paperLabel} · {orientationLabel} · {page.items.length}{" "}
                  {page.items.length === 1 ? "image" : "images"}
                </p>
              </div>
              <div className="flex items-center gap-1.5">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setPageIndex((current) => Math.max(0, Math.min(current, pageCount - 1) - 1))}
                  disabled={safeIndex === 0}
                >
                  <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                  Prev
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    setPageIndex((current) => Math.min(pageCount - 1, Math.min(current, pageCount - 1) + 1))
                  }
                  disabled={safeIndex >= pageCount - 1}
                >
                  Next
                  <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label="Close preview"
                  onClick={() => setZoomed(false)}
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </Button>
              </div>
            </div>
            <div className="overflow-auto rounded-xl border border-border bg-surface-muted p-4">
              <PageCanvas page={page} thumbs={thumbs} maxWidthClass="max-w-[540px]" />
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
