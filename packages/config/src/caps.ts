import { DEFAULT_MAX_IMAGES_PER_JOB } from "./defaults";

export interface CapAllowed {
  allowed: true;
  limit: number;
}

export interface CapRefused {
  allowed: false;
  limit: number;
  readyCount: number;
}

export type CapDecision = CapAllowed | CapRefused;

export function evaluateCap(readyCount: number, limit = DEFAULT_MAX_IMAGES_PER_JOB): CapDecision {
  const safeLimit = Number.isFinite(limit) && limit >= 1 ? Math.floor(limit) : DEFAULT_MAX_IMAGES_PER_JOB;
  if (readyCount > safeLimit) {
    return { allowed: false, limit: safeLimit, readyCount };
  }
  return { allowed: true, limit: safeLimit };
}
