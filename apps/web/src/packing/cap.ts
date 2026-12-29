import { DEFAULT_MAX_IMAGES_PER_JOB, evaluateCap } from "@packpdf/config";

export function capNotice(readyCount: number, limit = DEFAULT_MAX_IMAGES_PER_JOB): string | null {
  const decision = evaluateCap(readyCount, limit);
  if (decision.allowed) return null;
  const excess = readyCount - decision.limit;
  const plural = excess === 1 ? "image" : "images";
  return `This batch has ${readyCount} images, which exceeds the ${decision.limit}-image limit per PDF. Remove ${excess} ${plural} to continue.`;
}
