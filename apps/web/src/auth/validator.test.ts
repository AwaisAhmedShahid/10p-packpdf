import { describe, expect, it } from "vitest";
import { validateEnterpriseAccount } from "./validator";

const TENANT_ID = "22222222-2222-4222-8222-222222222222";
const POLICY = { tenantId: TENANT_ID, allowedDomain: "10pearls.com" };
const FUTURE_EXP = Math.floor(Date.now() / 1000) + 3600;

describe("validateEnterpriseAccount", () => {
  it("accepts a valid @10pearls.com member from the authorized tenant", () => {
    const result = validateEnterpriseAccount(
      {
        username: "Awais.Khan@10Pearls.com",
        name: "Awais Khan",
        tenantId: TENANT_ID.toUpperCase(),
        idTokenClaims: {
          tid: TENANT_ID,
          preferred_username: "Awais.Khan@10Pearls.com",
          name: "Awais Khan",
          acct: 0,
          exp: FUTURE_EXP,
        },
      },
      POLICY,
    );

    expect(result).toEqual({
      ok: true,
      user: {
        email: "awais.khan@10pearls.com",
        name: "Awais Khan",
        initials: "AK",
        tenantId: TENANT_ID,
      },
    });
  });

  it("rejects accounts from a different Microsoft tenant", () => {
    const result = validateEnterpriseAccount(
      {
        username: "employee@10pearls.com",
        tenantId: "99999999-9999-4999-8999-999999999999",
        idTokenClaims: {
          tid: "99999999-9999-4999-8999-999999999999",
          preferred_username: "employee@10pearls.com",
          exp: FUTURE_EXP,
        },
      },
      POLICY,
    );
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.reason).toBe("wrong_tenant");
  });

  it("rejects non-10pearls.com emails, subdomains, and suffix lookalikes", () => {
    for (const email of [
      "person@gmail.com",
      "person@10pearls.org",
      "person@evil10pearls.com",
      "person@sub.10pearls.com",
      "person@10pearls.com.evil.net",
    ]) {
      const result = validateEnterpriseAccount(
        {
          username: email,
          tenantId: TENANT_ID,
          idTokenClaims: { tid: TENANT_ID, preferred_username: email, exp: FUTURE_EXP },
        },
        POLICY,
      );
      expect(result.ok, `expected ${email} to be rejected`).toBe(false);
      if (!result.ok) expect(result.reason).toBe("wrong_domain");
    }
  });

  it("rejects external B2B guest accounts via acct === 1 or #EXT# UPN", () => {
    const guestByClaim = validateEnterpriseAccount(
      {
        username: "contractor@10pearls.com",
        tenantId: TENANT_ID,
        idTokenClaims: { tid: TENANT_ID, preferred_username: "contractor@10pearls.com", acct: 1, exp: FUTURE_EXP },
      },
      POLICY,
    );
    expect(guestByClaim.ok).toBe(false);
    if (!guestByClaim.ok) expect(guestByClaim.reason).toBe("guest_account");

    const guestByUpn = validateEnterpriseAccount(
      {
        username: "partner_gmail.com#EXT#@10pearls.onmicrosoft.com",
        tenantId: TENANT_ID,
        idTokenClaims: {
          tid: TENANT_ID,
          preferred_username: "partner_gmail.com#EXT#@10pearls.onmicrosoft.com",
          exp: FUTURE_EXP,
        },
      },
      POLICY,
    );
    expect(guestByUpn.ok).toBe(false);
    if (!guestByUpn.ok) expect(guestByUpn.reason).toBe("guest_account");
  });

  it("rejects expired ID tokens", () => {
    const result = validateEnterpriseAccount(
      {
        username: "employee@10pearls.com",
        tenantId: TENANT_ID,
        idTokenClaims: {
          tid: TENANT_ID,
          preferred_username: "employee@10pearls.com",
          exp: Math.floor(Date.now() / 1000) - 60,
        },
      },
      POLICY,
    );
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.reason).toBe("token_expired");
  });

  it("rejects missing or malformed email addresses", () => {
    const missing = validateEnterpriseAccount(null, POLICY);
    expect(missing.ok).toBe(false);

    const malformed = validateEnterpriseAccount(
      {
        username: "not an email",
        tenantId: TENANT_ID,
        idTokenClaims: { tid: TENANT_ID, preferred_username: "not an email", exp: FUTURE_EXP },
      },
      POLICY,
    );
    expect(malformed.ok).toBe(false);
    if (!malformed.ok) expect(malformed.reason).toBe("invalid_email");
  });
});
