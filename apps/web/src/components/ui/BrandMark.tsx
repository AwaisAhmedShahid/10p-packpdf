import { cn } from "@/lib/utils";

export function BrandMark({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 36 36"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={cn("h-9 w-9 shrink-0", className)}
    >
      <rect width="36" height="36" rx="9" className="fill-brand" />
      <rect x="7" y="7" width="10" height="12" rx="2" className="fill-brand-foreground" />
      <rect x="19" y="7" width="10" height="7" rx="2" className="fill-brand-foreground/65" />
      <rect x="19" y="16" width="10" height="13" rx="2" className="fill-brand-foreground" />
      <rect x="7" y="21" width="10" height="8" rx="2" className="fill-brand-foreground/65" />
    </svg>
  );
}
