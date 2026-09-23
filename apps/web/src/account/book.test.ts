import { createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";
import { AccountBook, planFromLemonEvent, verifyLemonSignature } from "./book";

const admin = "awais@localhost";
const tester = "pro@localhost";

function book(): AccountBook {
  return new AccountBook({ adminEmail: admin, testUserEmail: tester, now: () => 1_000_000 });
}

describe("magic links", () => {
  it("signs in the admin and the test user, and nobody else", () => {
    const accounts = book();
    expect(accounts.requestMagicLink("stranger@example.com").ok).toBe(false);
    const issued = accounts.requestMagicLink(admin);
    expect(issued.ok).toBe(true);
    if (!issued.ok) return;
    expect(accounts.consumeMagicLink(issued.token)).toMatchObject({ email: admin, role: "admin" });
    expect(accounts.consumeMagicLink(issued.token)).toBeNull();
  });

  it("rejects an expired link", () => {
    let now = 1_000_000;
    const accounts = new AccountBook({ adminEmail: admin, testUserEmail: tester, now: () => now });
    const issued = accounts.requestMagicLink(tester);
    if (!issued.ok) throw new Error("expected a link");
    now += 16 * 60 * 1000;
    expect(accounts.consumeMagicLink(issued.token)).toBeNull();
  });
});

describe("plans", () => {
  it("starts the admin on free and the test user on Pro", () => {
    const accounts = book();
    expect(accounts.planForSession(admin)).toBe("free");
    expect(accounts.planForSession(tester)).toBe("pro");
    expect(accounts.list()).toEqual([
      { email: admin, plan: "free" },
      { email: tester, plan: "pro" },
    ]);
  });

  it("lets a Lemon Squeezy webhook set Pro and return an account to free", () => {
    const accounts = book();
    expect(
      accounts.applyLemonEvent({
        meta: { event_name: "subscription_created" },
        data: { attributes: { user_email: admin, status: "active" } },
      }),
    ).toBe(true);
    expect(accounts.planForSession(admin)).toBe("pro");
    expect(
      accounts.applyLemonEvent({
        meta: { event_name: "subscription_cancelled" },
        data: { attributes: { user_email: admin, status: "cancelled" } },
      }),
    ).toBe(true);
    expect(accounts.planForSession(admin)).toBe("free");
  });

  it("ignores a webhook for any other email", () => {
    const accounts = book();
    expect(
      accounts.applyLemonEvent({
        meta: { event_name: "subscription_created" },
        data: { attributes: { user_email: "other@example.com", status: "active" } },
      }),
    ).toBe(false);
    expect(accounts.list()).toHaveLength(2);
  });
});

describe("Lemon Squeezy helpers", () => {
  it("reads the plan from a subscription event", () => {
    expect(
      planFromLemonEvent({
        meta: { event_name: "subscription_updated" },
        data: { attributes: { user_email: tester, status: "on_trial" } },
      }),
    ).toEqual({ email: tester, plan: "pro" });
    expect(
      planFromLemonEvent({
        meta: { event_name: "subscription_expired" },
        data: { attributes: { user_email: tester, status: "expired" } },
      }),
    ).toEqual({ email: tester, plan: "free" });
    expect(planFromLemonEvent({ meta: { event_name: "order_created" } })).toBeNull();
  });

  it("checks the webhook signature", () => {
    const body = '{"ok":true}';
    const secret = "test-secret";
    const signature = createHmac("sha256", secret).update(body).digest("hex");
    expect(verifyLemonSignature(body, signature, secret)).toBe(true);
    expect(verifyLemonSignature(body, "nope", secret)).toBe(false);
  });
});
