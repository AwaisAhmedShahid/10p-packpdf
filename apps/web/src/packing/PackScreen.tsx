import { hasSessionMarker, fetchPlan } from "../account/plan-client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatBytes } from "@/lib/utils";
import { useEffect, useRef, useState } from "react";
import { capNotice } from "./cap";
import { CapBanner } from "./CapBanner";
import { filesFromDataTransfer, folderNameFromFiles } from "./files";
import { Preview } from "./Preview";
import { usePackStore } from "./store";

export function PackScreen() {
  const files = usePackStore((state) => state.files);
  const config = usePackStore((state) => state.config);
  const plan = usePackStore((state) => state.plan);
  const phase = usePackStore((state) => state.phase);
  const stage = usePackStore((state) => state.stage);
  const progress = usePackStore((state) => state.progress);
  const result = usePackStore((state) => state.result);
  const notice = usePackStore((state) => state.notice);
  const addFiles = usePackStore((state) => state.addFiles);
  const removeFile = usePackStore((state) => state.removeFile);
  const updateSettings = usePackStore((state) => state.updateSettings);
  const generate = usePackStore((state) => state.generate);
  const createAnother = usePackStore((state) => state.createAnother);
  const setPlan = usePackStore((state) => state.setPlan);
  const fileRef = useRef<HTMLInputElement>(null);
  const folderRef = useRef<HTMLInputElement>(null);
  const [dragOver, setDragOver] = useState(false);

  useEffect(() => {
    if (!hasSessionMarker()) return;
    let cancelled = false;
    void fetchPlan().then((next) => {
      if (!cancelled) setPlan(next);
    });
    return () => {
      cancelled = true;
    };
  }, [setPlan]);

  const readyCount = files.filter((file) => file.status === "ready").length;
  const failedCount = files.length - readyCount;

  async function takeFiles(list: File[], folderName?: string) {
    if (list.length === 0) return;
    await addFiles(list, folderName);
  }

  return (
    <div className="min-h-screen">
      <header className="border-b border-[#e4ddd2] bg-[#f7f4ee]">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-4">
          <div>
            <p className="text-lg font-semibold tracking-tight">PackPDF</p>
            <p className="text-sm text-[#0f6b4c]">Your images stay on your device.</p>
          </div>
          <a className="text-sm underline" href="/account">
            Account
          </a>
        </div>
      </header>

      <main className="mx-auto grid max-w-6xl gap-6 px-4 py-6 lg:grid-cols-[minmax(0,1.2fr)_minmax(18rem,0.8fr)]">
        <section className="space-y-4">
          <div
            className={`rounded-lg border border-dashed bg-white px-6 py-10 text-center ${dragOver ? "border-[#0f6b4c] bg-[#f3faf6]" : "border-[#cfc6b8]"}`}
            onDragOver={(event) => {
              event.preventDefault();
              setDragOver(true);
            }}
            onDragLeave={() => setDragOver(false)}
            onDrop={(event) => {
              event.preventDefault();
              setDragOver(false);
              void filesFromDataTransfer(event.dataTransfer).then(({ files: dropped, folderName }) => {
                void takeFiles(dropped, folderName);
              });
            }}
          >
            <h1 className="text-xl font-semibold">Drop images here to get started</h1>
            <p className="mt-2 text-sm text-[#6b625a]">JPEG, PNG, and WebP. Anything else is listed and skipped.</p>
            <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
              <Button type="button" onClick={() => fileRef.current?.click()}>
                Select images
              </Button>
              <Button type="button" variant="outline" onClick={() => folderRef.current?.click()}>
                Select folder
              </Button>
            </div>
            <p className="mt-5 text-sm text-[#3f3832]">Your images stay on your device.</p>
            <input
              ref={fileRef}
              className="sr-only"
              type="file"
              multiple
              accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp"
              data-testid="file-input"
              onChange={(event) => {
                void takeFiles([...(event.target.files ?? [])]);
                event.target.value = "";
              }}
            />
            <input
              ref={folderRef}
              className="sr-only"
              type="file"
              multiple
              data-testid="folder-input"
              onChange={(event) => {
                const selected = [...(event.target.files ?? [])];
                void takeFiles(selected, folderNameFromFiles(selected));
                event.target.value = "";
              }}
              {...{ webkitdirectory: "", directory: "" }}
            />
          </div>

          {files.length > 0 ? (
            <div className="rounded-lg border border-[#e4ddd2] bg-white p-4">
              <p className="text-sm font-medium">
                {files.length} {files.length === 1 ? "file" : "files"} selected
                {failedCount > 0 ? ` · ${readyCount} ready · ${failedCount} skipped` : ""}
              </p>
              <ul className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
                {files.map((file) => (
                  <li key={file.id} className="rounded-md border border-[#ece5da] p-2">
                    <div className="flex aspect-[4/3] items-center justify-center overflow-hidden bg-[#f6f3ec]">
                      {file.thumbnailUrl ? (
                        <img src={file.thumbnailUrl} alt="" className="h-full w-full object-contain" />
                      ) : (
                        <span className="px-2 text-center text-xs text-[#8f2d2d]">{file.error ?? "No preview"}</span>
                      )}
                    </div>
                    <p className="mt-2 truncate text-xs" title={file.name}>
                      {file.name}
                    </p>
                    <p className="text-xs text-[#6b625a]">{file.status === "ready" ? "Ready" : file.error}</p>
                    <button
                      type="button"
                      className="mt-2 text-xs underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0f6b4c]"
                      onClick={() => removeFile(file.id)}
                    >
                      Remove {file.name}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </section>

        <aside className="space-y-4">
          <form
            className="space-y-4 rounded-lg border border-[#e4ddd2] bg-white p-4"
            onSubmit={(event) => {
              event.preventDefault();
              void generate();
            }}
          >
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label htmlFor="paper">Paper</Label>
                <select
                  id="paper"
                  className="h-10 w-full rounded-md border border-[#d9d1c5] bg-white px-2 text-sm"
                  value={config.paper}
                  onChange={(event) => updateSettings({ paper: event.target.value as "A4" | "LETTER" })}
                >
                  <option value="A4">A4</option>
                  <option value="LETTER">Letter</option>
                </select>
              </div>
              <div className="space-y-1">
                <Label htmlFor="orientation">Orientation</Label>
                <select
                  id="orientation"
                  className="h-10 w-full rounded-md border border-[#d9d1c5] bg-white px-2 text-sm"
                  value={config.orientation}
                  onChange={(event) =>
                    updateSettings({ orientation: event.target.value as "PORTRAIT" | "LANDSCAPE" | "AUTO" })
                  }
                >
                  <option value="AUTO">Auto</option>
                  <option value="PORTRAIT">Portrait</option>
                  <option value="LANDSCAPE">Landscape</option>
                </select>
              </div>
              <div className="space-y-1">
                <Label htmlFor="margin">Margin (mm)</Label>
                <Input
                  id="margin"
                  type="number"
                  min={0}
                  max={40}
                  step={1}
                  value={config.margin}
                  onChange={(event) => updateSettings({ margin: Number(event.target.value) })}
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="gap">Gap (mm)</Label>
                <Input
                  id="gap"
                  type="number"
                  min={0}
                  max={30}
                  step={1}
                  value={config.gap}
                  onChange={(event) => updateSettings({ gap: Number(event.target.value) })}
                />
              </div>
            </div>
            <div className="space-y-1">
              <Label htmlFor="filename">File name</Label>
              <Input
                id="filename"
                value={config.outputFileName}
                onChange={(event) => updateSettings({ outputFileName: event.target.value })}
              />
            </div>
            <CapBanner readyCount={readyCount} plan={plan} />
            {notice && notice !== capNotice(readyCount, plan) ? (
              <p role="alert" className="text-sm text-[#8f2d2d]">
                {notice}
              </p>
            ) : null}
            <Button type="submit" variant="accent" disabled={phase === "working"}>
              Generate PDF
            </Button>
          </form>

          <section className="rounded-lg border border-[#e4ddd2] bg-white p-4" aria-live="polite">
            <h2 className="mb-3 text-sm font-medium">Preview</h2>
            <Preview files={files} config={config} />
          </section>

          {phase === "working" ? (
            <section className="rounded-lg border border-[#e4ddd2] bg-white p-4" aria-live="polite">
              <p className="text-sm">{stage}</p>
              <div
                className="mt-3 h-2 overflow-hidden rounded bg-[#efeae1]"
                role="progressbar"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={Math.round(progress * 100)}
              >
                <div className="h-full bg-[#0f6b4c]" style={{ width: `${Math.round(progress * 100)}%` }} />
              </div>
            </section>
          ) : null}

          {result ? (
            <section className="rounded-lg border border-[#e4ddd2] bg-white p-4">
              <p className="font-medium">PDF generated</p>
              <p className="mt-1 text-sm text-[#3f3832]">
                {result.pages} {result.pages === 1 ? "page" : "pages"} · {formatBytes(result.bytes)}
              </p>
              <div className="mt-4 flex flex-wrap gap-3">
                <a
                  className="inline-flex h-10 items-center rounded-md bg-[#0f6b4c] px-4 text-sm font-medium text-white"
                  href={result.url}
                  download={result.fileName}
                >
                  Download
                </a>
                <Button type="button" variant="outline" onClick={createAnother}>
                  Create another
                </Button>
              </div>
            </section>
          ) : null}
        </aside>
      </main>
    </div>
  );
}
