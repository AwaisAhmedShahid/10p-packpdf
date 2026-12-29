import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../../..");

function readTree(directory: string): string {
  let text = "";
  for (const name of readdirSync(directory)) {
    const full = path.join(directory, name);
    if (statSync(full).isDirectory()) text += readTree(full);
    else if (/\.(ts|tsx|css|html)$/.test(name) && !/\.test\.(ts|tsx)$/.test(name)) {
      text += `\n${readFileSync(full, "utf8")}`;
    }
  }
  return text;
}

describe("packing privacy & security hardening", () => {
  it("keeps the privacy guarantee and loads no third-party scripts or billing code", () => {
    const packing = readTree(path.join(root, "apps/web/src/packing"));
    const worker = readFileSync(path.join(root, "apps/web/src/workers/generate.worker.ts"), "utf8");
    const html = readFileSync(path.join(root, "apps/web/index.html"), "utf8");
    const shell = `${readFileSync(path.join(root, "apps/web/src/App.tsx"), "utf8")}\n${readFileSync(path.join(root, "apps/web/src/main.tsx"), "utf8")}`;
    const surface = `${packing}\n${worker}\n${html}\n${shell}`;

    expect(packing).toContain("Your images stay on your device.");
    expect(html).not.toMatch(/src="https?:/);
    // Ensure no inline script bodies in index.html so strict CSP script-src 'self' holds
    expect(html).not.toMatch(/<script(?![^>]*\bsrc=)[^>]*>/i);

    for (const banned of ["lemonsqueezy", "supabase", "googletagmanager", "adsense", "stripe", "gtag", "mixpanel"]) {
      expect(surface.toLowerCase()).not.toContain(banned);
    }
  });

  it("ships hardened Azure Static Web Apps CSP and security headers", () => {
    const raw = readFileSync(path.join(root, "apps/web/public/staticwebapp.config.json"), "utf8");
    const config = JSON.parse(raw) as { globalHeaders?: Record<string, string> };
    const headers = config.globalHeaders ?? {};

    expect(headers["X-Frame-Options"]).toBe("DENY");
    expect(headers["X-Content-Type-Options"]).toBe("nosniff");
    expect(headers["Referrer-Policy"]).toBe("no-referrer");
    expect(headers["Strict-Transport-Security"]).toContain("max-age=31536000");

    const csp = headers["Content-Security-Policy"] ?? "";
    expect(csp).toContain("script-src 'self'");
    expect(csp).not.toContain("script-src 'self' 'unsafe-inline'");
    expect(csp).toContain("connect-src 'self' https://login.microsoftonline.com");
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).toContain("object-src 'none'");
  });
});
