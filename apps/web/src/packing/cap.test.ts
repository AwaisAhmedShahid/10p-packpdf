import { describe, expect, it } from "vitest";
import { capNotice } from "./cap";

describe("capNotice", () => {
  it("returns null within the default 100-image limit", () => {
    expect(capNotice(100)).toBeNull();
  });

  it("explains the excess when above the default 100-image limit", () => {
    const notice = capNotice(103);
    expect(notice).toMatch(/103/);
    expect(notice).toMatch(/100/);
    expect(notice).toMatch(/Remove 3 images/i);
    expect(notice).not.toMatch(/subscribe/i);
  });

  it("supports a custom configurable limit", () => {
    expect(capNotice(15, 15)).toBeNull();
    const notice = capNotice(16, 15);
    expect(notice).toMatch(/16/);
    expect(notice).toMatch(/15/);
    expect(notice).toMatch(/Remove 1 image/i);
  });
});
