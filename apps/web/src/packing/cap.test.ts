import { describe, expect, it } from "vitest";
import { capNotice } from "./cap";

describe("capNotice", () => {
  it("says nothing when the free batch is within 10", () => {
    expect(capNotice(10, "free")).toBeNull();
  });

  it("refuses a free batch of 11 and names both ways forward", () => {
    const notice = capNotice(11, "free");
    expect(notice).toMatch(/11/);
    expect(notice).toMatch(/10/);
    expect(notice).toMatch(/Subscribe/);
    expect(notice).toMatch(/remove/i);
  });

  it("stops Pro at 100", () => {
    expect(capNotice(100, "pro")).toBeNull();
    expect(capNotice(101, "pro")).toMatch(/100/);
    expect(capNotice(101, "pro")).toMatch(/101/);
  });
});
