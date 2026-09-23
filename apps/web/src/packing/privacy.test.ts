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

describe("packing screen privacy", () => {
  it("keeps the privacy sentence and loads no third-party script", () => {
    const packing = readTree(path.join(root, "apps/web/src/packing"));
    const worker = readFileSync(path.join(root, "apps/web/src/workers/generate.worker.ts"), "utf8");
    const planClient = readFileSync(path.join(root, "apps/web/src/account/plan-client.ts"), "utf8");
    const html = readFileSync(path.join(root, "apps/web/index.html"), "utf8");
    const shell = `${readFileSync(path.join(root, "apps/web/src/App.tsx"), "utf8")}\n${readFileSync(path.join(root, "apps/web/src/main.tsx"), "utf8")}`;
    const surface = `${packing}\n${worker}\n${planClient}\n${html}\n${shell}`;
    expect(packing).toContain("Your images stay on your device.");
    expect(html).not.toMatch(/src="https?:/);
    for (const banned of ["lemonsqueezy", "supabase", "googletagmanager", "adsense", "stripe", "gtag"]) {
      expect(surface.toLowerCase()).not.toContain(banned);
    }
  });
});
