import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import type { Plan } from "@packpdf/shared";

const LINK_TTL_MS = 15 * 60 * 1000;

export interface AccountListItem {
  email: string;
  plan: Plan;
}

interface Account {
  email: string;
  plan: Plan;
  role: "admin" | "user";
}

interface LinkRecord {
  hash: string;
  email: string;
  expiresAt: number;
}

export interface SessionView {
  email: string;
  role: "admin" | "user";
}

function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export function verifyLemonSignature(rawBody: string, signature: string | undefined, secret: string): boolean {
  if (!signature) return false;
  const digest = createHmac("sha256", secret).update(rawBody).digest("hex");
  const left = Buffer.from(digest);
  const right = Buffer.from(signature);
  if (left.length !== right.length) return false;
  return timingSafeEqual(left, right);
}

export function planFromLemonEvent(body: unknown): { email: string; plan: Plan } | null {
  if (!body || typeof body !== "object") return null;
  const record = body as {
    meta?: { event_name?: string };
    data?: { attributes?: { user_email?: string; status?: string } };
  };
  const event = record.meta?.event_name ?? "";
  const email = record.data?.attributes?.user_email?.trim().toLowerCase();
  const status = record.data?.attributes?.status ?? "";
  if (!email) return null;

  if (event === "subscription_cancelled" || event === "subscription_expired" || event === "subscription_paused") {
    return { email, plan: "free" };
  }

  if (event === "subscription_created" || event === "subscription_updated" || event === "subscription_resumed") {
    if (status === "active" || status === "on_trial") return { email, plan: "pro" };
    if (status === "cancelled" || status === "expired" || status === "unpaid" || status === "paused") {
      return { email, plan: "free" };
    }
  }

  return null;
}

export function planResponse(plan: Plan): { plan: Plan } {
  return { plan };
}

export class AccountBook {
  private accounts: Account[];
  private links: LinkRecord[] = [];
  private sessions = new Map<string, string>();
  private readonly now: () => number;

  constructor(options: { adminEmail: string; testUserEmail: string; now?: () => number }) {
    this.now = options.now ?? (() => Date.now());
    this.accounts = [
      { email: options.adminEmail.trim().toLowerCase(), plan: "free", role: "admin" },
      { email: options.testUserEmail.trim().toLowerCase(), plan: "pro", role: "user" },
    ];
  }

  requestMagicLink(email: string): { ok: true; token: string } | { ok: false; error: string } {
    const normalized = email.trim().toLowerCase();
    const account = this.accounts.find((item) => item.email === normalized);
    if (!account) {
      return { ok: false, error: "That email is not one of the two accounts on this installation." };
    }
    const token = randomBytes(32).toString("hex");
    this.links.push({
      hash: hashToken(token),
      email: account.email,
      expiresAt: this.now() + LINK_TTL_MS,
    });
    return { ok: true, token };
  }

  consumeMagicLink(token: string): SessionView | null {
    const hash = hashToken(token);
    const index = this.links.findIndex((link) => link.hash === hash);
    const link = index >= 0 ? this.links[index] : undefined;
    if (!link) return null;
    this.links.splice(index, 1);
    if (link.expiresAt < this.now()) return null;
    const account = this.accounts.find((item) => item.email === link.email);
    if (!account) return null;
    return { email: account.email, role: account.role };
  }

  openSession(email: string): string {
    const token = randomBytes(32).toString("hex");
    this.sessions.set(token, email);
    return token;
  }

  session(token: string | undefined): SessionView | null {
    if (!token) return null;
    const email = this.sessions.get(token);
    if (!email) return null;
    const account = this.accounts.find((item) => item.email === email);
    if (!account) return null;
    return { email: account.email, role: account.role };
  }

  endSession(token: string | undefined): void {
    if (token) this.sessions.delete(token);
  }

  planForSession(email: string): Plan | null {
    return this.accounts.find((item) => item.email === email)?.plan ?? null;
  }

  applyLemonEvent(body: unknown): boolean {
    const change = planFromLemonEvent(body);
    if (!change) return false;
    const account = this.accounts.find((item) => item.email === change.email);
    if (!account) return false;
    account.plan = change.plan;
    return true;
  }

  restore(saved: readonly AccountListItem[]): void {
    for (const item of saved) {
      const account = this.accounts.find((entry) => entry.email === item.email);
      if (!account) continue;
      if (item.plan === "free" || item.plan === "pro") account.plan = item.plan;
    }
  }

  list(): AccountListItem[] {
    return this.accounts.map((account) => ({ email: account.email, plan: account.plan }));
  }
}
