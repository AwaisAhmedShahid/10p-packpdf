import { describe, expect, it } from "vitest";
import { parseAuthConfig } from "./config";

const CLIENT_ID = "11111111-1111-4111-8111-111111111111";
const TENANT_ID = "22222222-2222-4222-8222-222222222222";

describe("parseAuthConfig", () => {
  it("fails closed in production when client or tenant ID is missing", () => {
    const config = parseAuthConfig({ PROD: true, VITE_DEV_AUTH_BYPASS: "true" }, "https://packpdf.10pearls.com");
    expect(config.devAuthBypass).toBe(false);
    expect(config.isConfigured).toBe(false);
    expect(config.missingFields).toEqual(["VITE_AZURE_CLIENT_ID", "VITE_AZURE_TENANT_ID"]);
  });

  it("never enables devAuthBypass in production even with valid IDs", () => {
    const config = parseAuthConfig(
      {
        PROD: true,
        VITE_AZURE_CLIENT_ID: CLIENT_ID,
        VITE_AZURE_TENANT_ID: TENANT_ID,
        VITE_DEV_AUTH_BYPASS: "true",
      },
      "https://packpdf.10pearls.com",
    );
    expect(config.devAuthBypass).toBe(false);
    expect(config.isConfigured).toBe(true);
    expect(config.allowedDomain).toBe("10pearls.com");
    expect(config.redirectUri).toBe("https://packpdf.10pearls.com");
  });

  it("allows devAuthBypass only in non-production environments", () => {
    const config = parseAuthConfig({ PROD: false, VITE_DEV_AUTH_BYPASS: "true" }, "http://127.0.0.1:47231");
    expect(config.devAuthBypass).toBe(true);
    expect(config.isConfigured).toBe(true);
  });

  it("validates VITE_MAX_IMAGES_PER_JOB and falls back to 100 on invalid input", () => {
    expect(parseAuthConfig({ VITE_MAX_IMAGES_PER_JOB: "150" }).maxImagesPerJob).toBe(150);
    expect(parseAuthConfig({ VITE_MAX_IMAGES_PER_JOB: "0" }).maxImagesPerJob).toBe(100);
    expect(parseAuthConfig({ VITE_MAX_IMAGES_PER_JOB: "9999" }).maxImagesPerJob).toBe(100);
    expect(parseAuthConfig({ VITE_MAX_IMAGES_PER_JOB: "abc" }).maxImagesPerJob).toBe(100);
  });
});
