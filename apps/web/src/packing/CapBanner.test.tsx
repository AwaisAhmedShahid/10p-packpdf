// @vitest-environment happy-dom
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { CapBanner } from "./CapBanner";

describe("CapBanner", () => {
  it("offers subscribe when a free batch is over 10", () => {
    render(<CapBanner readyCount={11} plan="free" />);
    expect(screen.getByRole("alert").textContent).toMatch(/remove/i);
    expect(screen.getByRole("link", { name: "Subscribe" }).getAttribute("href")).toBe("/account");
  });

  it("does not offer a checkout when Pro is over 100", () => {
    render(<CapBanner readyCount={101} plan="pro" />);
    expect(screen.getByRole("alert").textContent).toMatch(/100/);
    expect(screen.queryByRole("link", { name: "Subscribe" })).toBeNull();
  });
});
