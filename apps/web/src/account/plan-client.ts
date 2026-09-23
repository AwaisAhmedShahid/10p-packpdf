import type { Plan } from "@packpdf/shared";

export function hasSessionMarker(): boolean {
  return document.cookie.split(";").some((part) => part.trim().startsWith("packpdf_signed_in="));
}

export async function fetchPlan(): Promise<Plan> {
  const response = await fetch("/api/plan", { credentials: "same-origin" });
  if (!response.ok) return "free";
  const body: unknown = await response.json();
  if (body && typeof body === "object" && "plan" in body && (body as { plan?: string }).plan === "pro") {
    return "pro";
  }
  return "free";
}
