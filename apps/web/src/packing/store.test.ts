// @vitest-environment happy-dom
import { beforeEach, describe, expect, it } from "vitest";
import { usePackStore } from "./store";

describe("usePackStore actions", () => {
  beforeEach(() => {
    usePackStore.getState().createAnother();
    usePackStore.getState().setMaxImages(100);
  });

  it("updates live settings and rejects out-of-range values", () => {
    usePackStore.getState().updateSettings({ paper: "LETTER", margin: 12, gap: 6, outputFileName: "q4-receipts.pdf" });
    expect(usePackStore.getState().config.paper).toBe("LETTER");
    expect(usePackStore.getState().config.margin).toBe(12);
    expect(usePackStore.getState().config.outputFileName).toBe("q4-receipts.pdf");

    // Margin > 40 is rejected by Zod schema
    usePackStore.getState().updateSettings({ margin: 99 });
    expect(usePackStore.getState().config.margin).toBe(12);
  });

  it("removes failed files and clears all files cleanly", () => {
    usePackStore.setState({
      files: [
        { id: "1", name: "good.png", status: "ready" },
        { id: "2", name: "bad.heic", status: "error", error: "Unsupported format" },
      ],
    });

    usePackStore.getState().removeFailed();
    expect(usePackStore.getState().files.map((f) => f.id)).toEqual(["1"]);

    usePackStore.getState().clearAll();
    expect(usePackStore.getState().files).toEqual([]);
    expect(usePackStore.getState().notice).toBeNull();
  });

  it("updates cap notice when maxImages changes", () => {
    usePackStore.setState({
      files: Array.from({ length: 5 }, (_, idx) => ({ id: String(idx), name: `f-${idx}.png`, status: "ready" as const })),
    });
    usePackStore.getState().setMaxImages(3);
    expect(usePackStore.getState().notice).toMatch(/Remove 2 images/i);

    usePackStore.getState().setMaxImages(5);
    expect(usePackStore.getState().notice).toBeNull();
  });
});
