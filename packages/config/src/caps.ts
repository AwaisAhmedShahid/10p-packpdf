import type { Plan } from "@packpdf/shared";
import { FREE_IMAGE_CAP, PRO_IMAGE_CAP } from "./defaults";

export interface CapAllowed {
  allowed: true;
  limit: number;
  plan: Plan;
}

export interface CapRefused {
  allowed: false;
  limit: number;
  plan: Plan;
  readyCount: number;
}

export type CapDecision = CapAllowed | CapRefused;

export function evaluateCap(readyCount: number, plan: Plan): CapDecision {
  const limit = plan === "pro" ? PRO_IMAGE_CAP : FREE_IMAGE_CAP;
  if (readyCount > limit) {
    return { allowed: false, limit, plan, readyCount };
  }
  return { allowed: true, limit, plan };
}
