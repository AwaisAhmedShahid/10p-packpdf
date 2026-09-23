// @vitest-environment happy-dom
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { AdminList } from "./AdminList";

describe("AdminList", () => {
  it("shows free or Pro and nothing to edit", () => {
    render(
      <AdminList
        accounts={[
          { email: "awais@localhost", plan: "free" },
          { email: "pro@localhost", plan: "pro" },
        ]}
      />,
    );
    expect(screen.getByText("awais@localhost")).toBeTruthy();
    expect(screen.getByText("Free")).toBeTruthy();
    expect(screen.getByText("Pro")).toBeTruthy();
    expect(screen.queryByRole("button")).toBeNull();
    expect(screen.queryByRole("textbox")).toBeNull();
  });
});
