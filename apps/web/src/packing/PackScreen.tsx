import { useAuth } from "@/auth/AuthProvider";
import { BrandMark } from "@/components/ui/BrandMark";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatBytes } from "@/lib/utils";
import { ThemeToggle } from "@/theme/ThemeToggle";
import {
  CheckCircle2,
  Download,
  FilePlus2,
  FolderOpen,
  ImagePlus,
  LogOut,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Trash2,
  UploadCloud,
  X,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { capNotice } from "./cap";
import { CapBanner } from "./CapBanner";
import { filesFromDataTransfer, folderNameFromFiles } from "./files";
import { Preview } from "./Preview";
import { usePackStore } from "./store";

export function PackScreen() {
  const { user, signOut } = useAuth();
  const files = usePackStore((state) => state.files);
  const config = usePackStore((state) => state.config);
  const maxImages = usePackStore((state) => state.maxImages);
  const phase = usePackStore((state) => state.phase);
  const stage = usePackStore((state) => state.stage);
  const progress = usePackStore((state) => state.progress);
  const result = usePackStore((state) => state.result);
  const notice = usePackStore((state) => state.notice);
  const addFiles = usePackStore((state) => state.addFiles);
  const removeFile = usePackStore((state) => state.removeFile);
  const removeFailed = usePackStore((state) => state.removeFailed);
  const clearAll = usePackStore((state) => state.clearAll);
  const updateSettings = usePackStore((state) => state.updateSettings);
  const generate = usePackStore((state) => state.generate);
  const cancelGenerate = usePackStore((state) => state.cancelGenerate);
  const createAnother = usePackStore((state) => state.createAnother);

  const fileRef = useRef<HTMLInputElement>(null);
  const folderRef = useRef<HTMLInputElement>(null);
  const pasteCounterRef = useRef(1);
  const [dragOver, setDragOver] = useState(false);

  const readyFiles = useMemo(() => files.filter((file) => file.status === "ready"), [files]);
  const readyCount = readyFiles.length;
  const failedCount = files.length - readyCount;
  const totalBytes = useMemo(
    () => readyFiles.reduce((sum, file) => sum + (file.asset?.fileSize ?? 0), 0),
    [readyFiles],
  );

  async function takeFiles(list: File[], folderName?: string) {
    if (list.length === 0) return;
    await addFiles(list, folderName);
  }

  // Allow employees to paste screenshots/images directly from clipboard (Ctrl+V / Cmd+V)
  useEffect(() => {
    const onPaste = (event: ClipboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable)) {
        return;
      }
      const items = [...(event.clipboardData?.items ?? [])];
      const pasted: File[] = [];
      for (const item of items) {
        if (item.kind !== "file") continue;
        const file = item.getAsFile();
        if (!file) continue;
        const ext = file.type === "image/jpeg" ? "jpg" : file.type === "image/webp" ? "webp" : "png";
        const name = file.name && file.name !== "image.png" ? file.name : `pasted-${pasteCounterRef.current++}.${ext}`;
        pasted.push(new File([file], name, { type: file.type }));
      }
      if (pasted.length > 0) {
        event.preventDefault();
        void addFiles(pasted);
      }
    };
    window.addEventListener("paste", onPaste);
    return () => window.removeEventListener("paste", onPaste);
  }, [addFiles]);

  const activeCapNotice = capNotice(readyCount, maxImages);

  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <header className="sticky top-0 z-30 border-b border-border/80 bg-surface/90 backdrop-blur">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <BrandMark className="h-9 w-9" />
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <p className="truncate text-base font-semibold tracking-tight text-foreground">10Pearls PackPDF</p>
                <span className="hidden items-center gap-1 rounded-full bg-brand-soft px-2 py-0.5 text-[11px] font-medium text-brand sm:inline-flex">
                  <ShieldCheck className="h-3 w-3" aria-hidden="true" />
                  On-device only
                </span>
              </div>
              <p className="truncate text-xs text-foreground-muted">Your images stay on your device.</p>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <ThemeToggle />
            {user ? (
              <div className="flex items-center gap-2 rounded-lg border border-border bg-surface-muted/70 py-1 pl-1.5 pr-2">
                <span
                  aria-hidden="true"
                  className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-brand text-xs font-semibold text-brand-foreground"
                >
                  {user.initials}
                </span>
                <div className="hidden max-w-[180px] leading-tight md:block">
                  <p className="truncate text-xs font-medium text-foreground">{user.name}</p>
                  <p className="truncate text-[11px] text-foreground-muted">{user.email}</p>
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="h-7 w-7"
                  aria-label="Sign out"
                  title="Sign out"
                  onClick={() => void signOut()}
                >
                  <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                </Button>
              </div>
            ) : null}
          </div>
        </div>
      </header>

      <main className="mx-auto grid w-full max-w-7xl flex-1 gap-6 px-4 py-6 sm:px-6 lg:grid-cols-[minmax(0,1.25fr)_minmax(21rem,0.85fr)] lg:items-start">
        {/* Left Workspace: Dropzone & Selected Files */}
        <section className="min-w-0 space-y-5">
          <div
            className={`relative rounded-2xl border-2 border-dashed px-5 py-9 text-center transition-[border-color] sm:px-8 sm:py-11 ${
              dragOver
                ? "border-brand bg-brand-soft/60 shadow-sm"
                : "border-border-strong bg-surface hover:border-brand/60"
            }`}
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
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-soft text-brand">
              <UploadCloud className="h-6 w-6" aria-hidden="true" />
            </div>
            <h1 className="mt-4 text-lg font-semibold tracking-tight sm:text-xl">
              Drop invoice or receipt images here
            </h1>
            <p className="mx-auto mt-1.5 max-w-md text-sm text-foreground-muted">
              Supports JPEG, PNG, and WebP up to {maxImages} images per PDF. You can also paste screenshots with{" "}
              <kbd className="rounded border border-border bg-surface-muted px-1.5 py-0.5 font-mono text-[11px] text-foreground">
                Ctrl/⌘+V
              </kbd>
              .
            </p>
            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              <Button type="button" variant="accent" onClick={() => fileRef.current?.click()}>
                <ImagePlus className="h-4 w-4" aria-hidden="true" />
                Select images
              </Button>
              <Button type="button" variant="outline" onClick={() => folderRef.current?.click()}>
                <FolderOpen className="h-4 w-4" aria-hidden="true" />
                Select folder
              </Button>
            </div>
            <p className="mt-5 inline-flex items-center gap-1.5 text-xs font-medium text-brand">
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              Your images stay on your device.
            </p>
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
            <div className="rounded-2xl border border-border bg-surface p-4 shadow-sm sm:p-5">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-3.5">
                <div className="flex flex-wrap items-center gap-2 text-sm">
                  <span className="font-semibold text-foreground">
                    {files.length} {files.length === 1 ? "file" : "files"}
                  </span>
                  <span className="rounded-full bg-brand-soft px-2.5 py-0.5 text-xs font-medium text-brand">
                    {readyCount} / {maxImages} ready
                  </span>
                  {totalBytes > 0 ? (
                    <span className="text-xs text-foreground-muted">{formatBytes(totalBytes)}</span>
                  ) : null}
                  {failedCount > 0 ? (
                    <span className="rounded-full bg-danger-soft px-2.5 py-0.5 text-xs font-medium text-danger">
                      {failedCount} skipped
                    </span>
                  ) : null}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {failedCount > 0 ? (
                    <Button type="button" variant="outline" size="sm" onClick={removeFailed}>
                      Remove skipped
                    </Button>
                  ) : null}
                  <Button type="button" variant="ghost" size="sm" onClick={clearAll}>
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    Clear all
                  </Button>
                </div>
              </div>

              <ul className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-3">
                {files.map((file) => (
                  <li
                    key={file.id}
                    className={`group relative flex flex-col rounded-xl border p-2.5 transition-colors ${
                      file.status === "error"
                        ? "border-danger/30 bg-danger-soft/30"
                        : "border-border bg-surface-muted/40 hover:border-border-strong"
                    }`}
                  >
                    <div className="relative flex aspect-[4/3] items-center justify-center overflow-hidden rounded-lg bg-surface-muted">
                      {file.thumbnailUrl ? (
                        <img src={file.thumbnailUrl} alt="" className="h-full w-full object-contain" />
                      ) : (
                        <span className="px-3 text-center text-xs font-medium text-danger">
                          {file.error ?? "No preview"}
                        </span>
                      )}
                      <button
                        type="button"
                        aria-label={`Remove ${file.name}`}
                        title={`Remove ${file.name}`}
                        className="absolute right-1.5 top-1.5 inline-flex h-7 w-7 items-center justify-center rounded-md border border-border bg-surface/90 text-foreground-muted shadow-sm backdrop-blur transition-colors hover:border-danger/40 hover:bg-danger-soft hover:text-danger focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
                        onClick={() => removeFile(file.id)}
                      >
                        <X className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                    <p className="mt-2 truncate text-xs font-medium text-foreground" title={file.name}>
                      {file.name}
                    </p>
                    <p className="mt-0.5 truncate text-[11px] text-foreground-muted">
                      {file.status === "ready" && file.asset
                        ? `${file.asset.width}×${file.asset.height} · ${formatBytes(file.asset.fileSize)}`
                        : (file.error ?? "Skipped")}
                    </p>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </section>

        {/* Right Sidebar: Settings, Action, Progress/Result, Live Preview */}
        <aside className="min-w-0 space-y-5 lg:sticky lg:top-20">
          <form
            className="space-y-4 rounded-2xl border border-border bg-surface p-5 shadow-sm"
            onSubmit={(event) => {
              event.preventDefault();
              void generate();
            }}
          >
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-foreground">Layout settings</h2>
              <span className="text-[11px] text-foreground-muted">Smart rows · 150 DPI</span>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="paper">Paper</Label>
                <select
                  id="paper"
                  className="h-10 w-full rounded-lg border border-border-strong bg-surface px-2.5 text-sm text-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
                  value={config.paper}
                  onChange={(event) => updateSettings({ paper: event.target.value as "A4" | "LETTER" })}
                >
                  <option value="A4">A4</option>
                  <option value="LETTER">Letter</option>
                </select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="orientation">Orientation</Label>
                <select
                  id="orientation"
                  className="h-10 w-full rounded-lg border border-border-strong bg-surface px-2.5 text-sm text-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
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
              <div className="space-y-1.5">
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
              <div className="space-y-1.5">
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

            <div className="space-y-1.5">
              <Label htmlFor="filename">Output file name</Label>
              <Input
                id="filename"
                value={config.outputFileName}
                onChange={(event) => updateSettings({ outputFileName: event.target.value })}
              />
            </div>

            <CapBanner readyCount={readyCount} maxImages={maxImages} />

            {notice && notice !== activeCapNotice ? (
              <p
                role="alert"
                className="rounded-xl border border-danger/30 bg-danger-soft px-3.5 py-2.5 text-xs font-medium text-danger"
              >
                {notice}
              </p>
            ) : null}

            <Button type="submit" variant="accent" className="h-11 w-full" disabled={phase === "working"}>
              <Sparkles className="h-4 w-4" aria-hidden="true" />
              {phase === "working" ? "Generating PDF…" : "Generate PDF"}
            </Button>
          </form>

          {phase === "working" ? (
            <section className="rounded-2xl border border-border bg-surface p-5 shadow-sm" aria-live="polite">
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm font-medium text-foreground">{stage}</p>
                <span className="font-mono text-xs text-foreground-muted">{Math.round(progress * 100)}%</span>
              </div>
              <div
                className="mt-3 h-2 overflow-hidden rounded-full bg-surface-muted"
                role="progressbar"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={Math.round(progress * 100)}
              >
                <div
                  className="h-full rounded-full bg-brand transition-all duration-200"
                  style={{ width: `${Math.round(progress * 100)}%` }}
                />
              </div>
              <div className="mt-3 flex justify-end">
                <Button type="button" variant="ghost" size="sm" onClick={cancelGenerate}>
                  Cancel
                </Button>
              </div>
            </section>
          ) : null}

          {result ? (
            <section
              className="rounded-2xl border border-success/40 bg-success-soft/60 p-5 shadow-sm"
              aria-live="polite"
            >
              <div className="flex items-start gap-3">
                <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-success" aria-hidden="true" />
                <div className="min-w-0 flex-1">
                  <p className="font-semibold text-foreground">PDF ready to download</p>
                  <p className="mt-0.5 truncate text-xs text-foreground-muted" title={result.fileName}>
                    {result.fileName} · {result.pages} {result.pages === 1 ? "page" : "pages"} ·{" "}
                    {formatBytes(result.bytes)}
                  </p>
                </div>
              </div>
              <div className="mt-4 flex flex-wrap gap-2.5">
                <a
                  className="inline-flex h-10 flex-1 items-center justify-center gap-2 rounded-lg bg-brand px-4 text-sm font-medium text-brand-foreground shadow-sm transition-colors hover:bg-brand-hover focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
                  href={result.url}
                  download={result.fileName}
                >
                  <Download className="h-4 w-4" aria-hidden="true" />
                  Download
                </a>
                <Button type="button" variant="outline" onClick={createAnother}>
                  <RotateCcw className="h-4 w-4" aria-hidden="true" />
                  Create another
                </Button>
              </div>
            </section>
          ) : null}

          <section className="rounded-2xl border border-border bg-surface p-5 shadow-sm" aria-live="polite">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-sm font-semibold text-foreground">Preview</h2>
              {readyCount > 0 ? (
                <span className="inline-flex items-center gap-1 text-xs text-foreground-muted">
                  <FilePlus2 className="h-3.5 w-3.5" aria-hidden="true" />
                  {readyCount} {readyCount === 1 ? "image" : "images"}
                </span>
              ) : null}
            </div>
            <Preview files={files} config={config} />
          </section>
        </aside>
      </main>

      <footer className="border-t border-border/60 py-4 text-center text-xs text-foreground-muted">
        10Pearls PackPDF · Internal company tool · All image processing happens locally in your browser.
      </footer>
    </div>
  );
}
