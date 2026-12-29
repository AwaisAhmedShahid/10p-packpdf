// @vitest-environment happy-dom
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { CapBanner } from "./CapBanner";

describe("CapBanner", () => {
  it("renders nothing within the configured image limit", () => {
    const { container } = render(<CapBanner readyCount={100} maxImages={100} />);
    expect(container.firstChild).toBeNull();
  });

  it("warns when over the configured image limit and never shows billing links", () => {
    render(<CapBanner readyCount={101} maxImages={100} />);
    expect(screen.getByRole("alert").textContent).toMatch(/100/);
    expect(screen.getByRole("alert").textContent).toMatch(/Remove 1 image/i);
    expect(screen.queryByRole("link")).toBeNull();
  });
});
