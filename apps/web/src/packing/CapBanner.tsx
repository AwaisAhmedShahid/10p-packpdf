import { DEFAULT_MAX_IMAGES_PER_JOB } from "@packpdf/config";
import { AlertTriangle } from "lucide-react";
import { capNotice } from "./cap";

export function CapBanner({
  readyCount,
  maxImages = DEFAULT_MAX_IMAGES_PER_JOB,
}: {
  readyCount: number;
  maxImages?: number;
}) {
  const notice = capNotice(readyCount, maxImages);
  if (!notice) return null;
  return (
    <div
      role="alert"
      className="flex items-start gap-2.5 rounded-xl border border-warning/40 bg-warning-soft px-3.5 py-3 text-xs leading-relaxed text-warning"
    >
      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
      <p className="font-medium">{notice}</p>
    </div>
  );
}
