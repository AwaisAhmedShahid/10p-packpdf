const UNSAFE = /[^a-zA-Z0-9 _.-]+/g;

export function sanitizePdfFileName(input: string): string {
  const trimmed = input.trim();
  const segment = trimmed.split(/[/\\]/).filter(Boolean).pop() ?? "";
  const withoutExtension = segment.replace(/\.pdf$/i, "");
  const cleaned = withoutExtension
    .replace(UNSAFE, "-")
    .replace(/\s*-\s*/g, "-")
    .replace(/-+/g, "-")
    .replace(/^[-.\s]+|[-.\s]+$/g, "")
    .slice(0, 80)
    .replace(/[-.\s]+$/g, "");
  const base = cleaned || "invoices";
  return `${base}.pdf`;
}
