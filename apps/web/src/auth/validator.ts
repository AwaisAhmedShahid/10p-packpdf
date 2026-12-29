export interface EntraAccountLike {
  username?: string;
  name?: string;
  tenantId?: string;
  homeAccountId?: string;
  idTokenClaims?: {
    tid?: string;
    preferred_username?: string;
    email?: string;
    upn?: string;
    name?: string;
    acct?: number;
    exp?: number;
  };
}

export interface AuthenticatedUser {
  email: string;
  name: string;
  initials: string;
  tenantId: string;
}

export type AuthRejectionReason =
  | "missing_email"
  | "invalid_email"
  | "wrong_tenant"
  | "guest_account"
  | "wrong_domain"
  | "token_expired";

export type AuthValidationResult =
  | { ok: true; user: AuthenticatedUser }
  | { ok: false; reason: AuthRejectionReason; email?: string; message: string };

export interface ValidationPolicy {
  tenantId: string;
  allowedDomain: string;
  skipTenantCheck?: boolean;
}

function extractInitials(name: string, email: string): string {
  const cleaned = name.trim();
  if (cleaned) {
    const parts = cleaned.split(/\s+/).filter(Boolean);
    const first = parts[0]?.[0] ?? "";
    const last = parts.length > 1 ? (parts[parts.length - 1]?.[0] ?? "") : "";
    const combined = `${first}${last}`.toUpperCase();
    if (combined) return combined;
  }
  return email.slice(0, 2).toUpperCase();
}

function parseStrictEmail(raw: string): { local: string; domain: string; normalized: string } | null {
  const normalized = raw.trim().toLowerCase();
  if (!normalized || /\s/.test(normalized)) return null;
  const parts = normalized.split("@");
  if (parts.length !== 2) return null;
  const [local, domain] = parts;
  if (!local || !domain) return null;
  return { local, domain, normalized };
}

export function validateEnterpriseAccount(
  account: EntraAccountLike | null | undefined,
  policy: ValidationPolicy,
  nowMs = Date.now(),
): AuthValidationResult {
  if (!account) {
    return {
      ok: false,
      reason: "missing_email",
      message: "No Microsoft account information was returned.",
    };
  }

  const claims = account.idTokenClaims ?? {};

  // 1. Check ID token expiration when claim is present
  if (typeof claims.exp === "number" && claims.exp * 1000 <= nowMs) {
    return {
      ok: false,
      reason: "token_expired",
      message: "Your Microsoft sign-in session has expired. Please sign in again.",
    };
  }

  // 2. Enforce single-tenant ID match
  const expectedTenant = policy.tenantId.trim().toLowerCase();
  const actualTenant = (claims.tid ?? account.tenantId ?? "").trim().toLowerCase();
  if (!policy.skipTenantCheck) {
    if (!expectedTenant || !actualTenant || actualTenant !== expectedTenant) {
      return {
        ok: false,
        reason: "wrong_tenant",
        message: "This account does not belong to the authorized 10Pearls Microsoft tenant.",
      };
    }
  }

  // 3. Extract email / UPN and reject B2B guest accounts (#EXT# or acct === 1)
  const candidateEmail = claims.preferred_username ?? account.username ?? claims.upn ?? claims.email ?? "";
  const parsed = parseStrictEmail(candidateEmail);
  if (!parsed) {
    return {
      ok: false,
      reason: candidateEmail ? "invalid_email" : "missing_email",
      message: "A valid Microsoft work email address is required to access this application.",
    };
  }

  const upnLower = (claims.upn ?? account.username ?? "").toLowerCase();
  if (claims.acct === 1 || parsed.normalized.includes("#ext#") || upnLower.includes("#ext#")) {
    return {
      ok: false,
      reason: "guest_account",
      email: parsed.normalized,
      message: `External guest accounts (${parsed.normalized}) cannot access 10Pearls PackPDF. Sign in with a full @${policy.allowedDomain} account.`,
    };
  }

  // 4. Enforce exact email domain match (rejects subdomains and suffix tricks)
  const allowedDomain = policy.allowedDomain.trim().toLowerCase();
  if (parsed.domain !== allowedDomain) {
    return {
      ok: false,
      reason: "wrong_domain",
      email: parsed.normalized,
      message: `Access is restricted to @${allowedDomain} Microsoft accounts. You signed in as ${parsed.normalized}.`,
    };
  }

  const displayName = (claims.name ?? account.name ?? parsed.local).trim() || parsed.local;
  return {
    ok: true,
    user: {
      email: parsed.normalized,
      name: displayName,
      initials: extractInitials(displayName, parsed.normalized),
      tenantId: actualTenant || expectedTenant || "local-dev",
    },
  };
}
