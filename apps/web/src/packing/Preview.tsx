import { calculateLayout } from "@packpdf/layout";
import type { PdfConfig } from "@packpdf/shared";
import { useMemo, useState } from "react";
import type { ListedFile } from "./store";

export function Preview({ files, config }: { files: ListedFile[]; config: PdfConfig }) {
  const ready = files.flatMap((file) => (file.asset ? [file.asset] : []));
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
  const pageCount = layout?.pages?.totalPages ?? 0;
  const safeIndex = pageCount === 0 ? 0 : Math.min(pageIndex, pageCount - 1);
  const page = layout?.pages?.pages[safeIndex];

  if (ready.length === 0) {
    return <p className="text-sm text-[#6b625a]">The preview appears after a readable image is added.</p>;
  }
  if (layout?.error) return <p className="text-sm text-[#8f2d2d]">{layout.error}</p>;
  if (!page) return null;

  return (
    <div>
      <div className="mb-3 flex items-center justify-between gap-3 text-sm">
        <p>
          Page {safeIndex + 1} of {pageCount}
        </p>
        <div className="flex gap-2">
          <button
            type="button"
            className="rounded border border-[#d9d1c5] bg-white px-2 py-1 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0f6b4c] disabled:opacity-40"
            onClick={() => setPageIndex((current) => Math.max(0, Math.min(current, pageCount - 1) - 1))}
            disabled={safeIndex === 0}
          >
            Previous
          </button>
          <button
            type="button"
            className="rounded border border-[#d9d1c5] bg-white px-2 py-1 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0f6b4c] disabled:opacity-40"
            onClick={() => setPageIndex((current) => Math.min(pageCount - 1, Math.min(current, pageCount - 1) + 1))}
            disabled={safeIndex >= pageCount - 1}
          >
            Next
          </button>
        </div>
      </div>
      <div className="mx-auto w-full max-w-[280px] bg-white shadow" style={{ aspectRatio: `${page.width} / ${page.height}` }}>
        <div className="relative h-full w-full">
          {page.items.map((item) => {
            const src = thumbs.get(item.imageId);
            return (
              <div
                key={item.imageId}
                className="absolute overflow-hidden bg-[#efeae1]"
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
    </div>
  );
}
