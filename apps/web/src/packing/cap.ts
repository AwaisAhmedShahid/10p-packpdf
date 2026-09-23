import { evaluateCap } from "@packpdf/config";
import type { Plan } from "@packpdf/shared";

export function capNotice(readyCount: number, plan: Plan): string | null {
  const decision = evaluateCap(readyCount, plan);
  if (decision.allowed) return null;
  if (plan === "free") {
    return `This job has ${readyCount} images. The free plan packs ${decision.limit}. Subscribe, or remove files down to ${decision.limit}.`;
  }
  return `This job has ${readyCount} images. Pro packs ${decision.limit} in this version. Remove files down to ${decision.limit}.`;
}
