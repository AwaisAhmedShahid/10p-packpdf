import { describe, expect, it } from "vitest";
import { sanitizePdfFileName } from "@packpdf/shared";

describe("sanitizePdfFileName", () => {
  it("keeps the default name", () => {
    expect(sanitizePdfFileName("invoices.pdf")).toBe("invoices.pdf");
  });

  it("adds a pdf extension when the folder name has none", () => {
    expect(sanitizePdfFileName("March invoices")).toBe("March invoices.pdf");
  });

  it("strips a path and refuses to keep parent segments", () => {
    expect(sanitizePdfFileName("../../etc/passwd")).toBe("passwd.pdf");
  });

  it("drops characters that are unsafe in a file name", () => {
    expect(sanitizePdfFileName('quarter: "final"?.pdf')).toBe("quarter-final.pdf");
  });

  it("falls back when the name is empty", () => {
    expect(sanitizePdfFileName("   ")).toBe("invoices.pdf");
    expect(sanitizePdfFileName(".pdf")).toBe("invoices.pdf");
  });
});
