import { DEFAULT_MAX_IMAGES_PER_JOB, MAX_CONFIGURABLE_IMAGES_PER_JOB } from "@packpdf/config";
import { z } from "zod";

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DOMAIN_REGEX = /^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)+$/;

export interface AuthConfig {
  clientId: string;
  tenantId: string;
  allowedDomain: string;
  redirectUri: string;
  maxImagesPerJob: number;
  devAuthBypass: boolean;
  isConfigured: boolean;
  missingFields: string[];
}

export interface AuthEnvInput {
  VITE_AZURE_CLIENT_ID?: string;
  VITE_AZURE_TENANT_ID?: string;
  VITE_ALLOWED_EMAIL_DOMAIN?: string;
  VITE_AZURE_REDIRECT_URI?: string;
  VITE_MAX_IMAGES_PER_JOB?: string;
  VITE_DEV_AUTH_BYPASS?: string;
  PROD?: boolean;
}

const maxImagesSchema = z.coerce
  .number()
  .int()
  .min(1)
  .max(MAX_CONFIGURABLE_IMAGES_PER_JOB);

export function parseAuthConfig(
  env: AuthEnvInput,
  origin = typeof window !== "undefined" ? window.location.origin : "http://127.0.0.1:47231",
): AuthConfig {
  const isProd = Boolean(env.PROD);
  const clientId = (env.VITE_AZURE_CLIENT_ID ?? "").trim();
  const tenantId = (env.VITE_AZURE_TENANT_ID ?? "").trim();
  const rawDomain = (env.VITE_ALLOWED_EMAIL_DOMAIN ?? "10pearls.com").trim().toLowerCase();
  const allowedDomain = DOMAIN_REGEX.test(rawDomain) ? rawDomain : "10pearls.com";

  const rawRedirect = (env.VITE_AZURE_REDIRECT_URI ?? "").trim();
  const redirectUri = rawRedirect || origin;

  const parsedCap = maxImagesSchema.safeParse(env.VITE_MAX_IMAGES_PER_JOB);
  const maxImagesPerJob = parsedCap.success ? parsedCap.data : DEFAULT_MAX_IMAGES_PER_JOB;

  // Security invariant: Dev auth simulator can NEVER be active in production builds.
  const devAuthBypass = !isProd && env.VITE_DEV_AUTH_BYPASS === "true";

  const missingFields: string[] = [];
  if (!UUID_REGEX.test(clientId)) missingFields.push("VITE_AZURE_CLIENT_ID");
  if (!UUID_REGEX.test(tenantId)) missingFields.push("VITE_AZURE_TENANT_ID");

  const isConfigured = devAuthBypass || missingFields.length === 0;

  return {
    clientId,
    tenantId,
    allowedDomain,
    redirectUri,
    maxImagesPerJob,
    devAuthBypass,
    isConfigured,
    missingFields,
  };
}

let cachedConfig: AuthConfig | null = null;

export function getAuthConfig(): AuthConfig {
  if (!cachedConfig) {
    cachedConfig = parseAuthConfig({
      VITE_AZURE_CLIENT_ID: import.meta.env.VITE_AZURE_CLIENT_ID,
      VITE_AZURE_TENANT_ID: import.meta.env.VITE_AZURE_TENANT_ID,
      VITE_ALLOWED_EMAIL_DOMAIN: import.meta.env.VITE_ALLOWED_EMAIL_DOMAIN,
      VITE_AZURE_REDIRECT_URI: import.meta.env.VITE_AZURE_REDIRECT_URI,
      VITE_MAX_IMAGES_PER_JOB: import.meta.env.VITE_MAX_IMAGES_PER_JOB,
      VITE_DEV_AUTH_BYPASS: import.meta.env.VITE_DEV_AUTH_BYPASS,
      PROD: import.meta.env.PROD,
    });
  }
  return cachedConfig;
}
