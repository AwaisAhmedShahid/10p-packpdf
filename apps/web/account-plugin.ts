import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type { IncomingMessage, ServerResponse } from "node:http";
import type { Plugin } from "vite";
import { loadEnv } from "vite";
import { AccountBook, planResponse, verifyLemonSignature, type AccountListItem } from "./src/account/book";

function readBody(req: IncomingMessage): Promise<string> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    req.on("data", (chunk: Buffer) => chunks.push(chunk));
    req.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
    req.on("error", reject);
  });
}

function cookieJar(header: string | undefined): Record<string, string> {
  const jar: Record<string, string> = {};
  if (!header) return jar;
  for (const part of header.split(";")) {
    const [key, ...rest] = part.trim().split("=");
    if (!key) continue;
    jar[key] = decodeURIComponent(rest.join("="));
  }
  return jar;
}

function sendJson(res: ServerResponse, status: number, body: unknown): void {
  res.statusCode = status;
  res.setHeader("content-type", "application/json");
  res.end(JSON.stringify(body));
}

function sessionCookies(token: string): string[] {
  return [
    `packpdf_session=${token}; HttpOnly; SameSite=Lax; Path=/; Max-Age=604800`,
    "packpdf_signed_in=1; SameSite=Lax; Path=/; Max-Age=604800",
  ];
}

function clearedCookies(): string[] {
  return [
    "packpdf_session=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0",
    "packpdf_signed_in=; SameSite=Lax; Path=/; Max-Age=0",
  ];
}

export function accountApi(): Plugin {
  return {
    name: "packpdf-account-api",
    configureServer(server) {
      const envDir =
        server.config.envDir || path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
      const env = loadEnv(server.config.mode, envDir, "");
      const book = new AccountBook({
        adminEmail: env.PACKPDF_ADMIN_EMAIL || "awais@localhost",
        testUserEmail: env.PACKPDF_TEST_USER_EMAIL || "pro@localhost",
      });
      const dataFile = path.join(envDir, ".data", "accounts.json");
      try {
        const saved = JSON.parse(readFileSync(dataFile, "utf8")) as AccountListItem[];
        if (Array.isArray(saved)) book.restore(saved);
      } catch {
        mkdirSync(path.dirname(dataFile), { recursive: true });
        writeFileSync(dataFile, JSON.stringify(book.list(), null, 2));
      }

      const persist = () => {
        mkdirSync(path.dirname(dataFile), { recursive: true });
        writeFileSync(dataFile, JSON.stringify(book.list(), null, 2));
      };

      server.middlewares.use(async (req, res, next) => {
        const url = new URL(req.url ?? "/", "http://127.0.0.1");
        if (!url.pathname.startsWith("/api/")) {
          next();
          return;
        }

        const cookies = cookieJar(req.headers.cookie);
        const current = book.session(cookies.packpdf_session);

        if (req.method === "POST" && url.pathname === "/api/auth/magic-link") {
          const raw = await readBody(req);
          let email = "";
          try {
            const body = JSON.parse(raw) as { email?: string };
            email = body.email ?? "";
          } catch {
            sendJson(res, 400, { ok: false, error: "Enter an email address." });
            return;
          }
          const issued = book.requestMagicLink(email);
          if (!issued.ok) {
            sendJson(res, 400, issued);
            return;
          }
          const payload: { ok: true; delivery: "local"; devLink?: string } = { ok: true, delivery: "local" };
          if (env.PACKPDF_EXPOSE_MAGIC_LINK === "1") {
            payload.devLink = `/api/auth/verify?token=${issued.token}`;
          }
          sendJson(res, 200, payload);
          return;
        }

        if (req.method === "GET" && url.pathname === "/api/auth/verify") {
          const token = url.searchParams.get("token") ?? "";
          const view = book.consumeMagicLink(token);
          if (!view) {
            res.statusCode = 302;
            res.setHeader("Location", "/account?error=link");
            res.end();
            return;
          }
          const sessionToken = book.openSession(view.email);
          res.statusCode = 302;
          res.setHeader("Set-Cookie", sessionCookies(sessionToken));
          res.setHeader("Location", "/account");
          res.end();
          return;
        }

        if (req.method === "POST" && url.pathname === "/api/auth/sign-out") {
          book.endSession(cookies.packpdf_session);
          res.statusCode = 302;
          res.setHeader("Set-Cookie", clearedCookies());
          res.setHeader("Location", "/account");
          res.end();
          return;
        }

        if (req.method === "GET" && url.pathname === "/api/session") {
          if (!current) {
            sendJson(res, 401, { error: "Sign in required." });
            return;
          }
          sendJson(res, 200, {
            email: current.email,
            role: current.role,
            plan: book.planForSession(current.email),
          });
          return;
        }

        if (req.method === "GET" && url.pathname === "/api/plan") {
          if (!current) {
            sendJson(res, 401, { error: "Sign in required." });
            return;
          }
          const plan = book.planForSession(current.email) ?? "free";
          sendJson(res, 200, planResponse(plan));
          return;
        }

        if (req.method === "GET" && url.pathname === "/api/admin/accounts") {
          if (!current || current.role !== "admin") {
            sendJson(res, 403, { error: "Admin only." });
            return;
          }
          sendJson(res, 200, { accounts: book.list() });
          return;
        }

        if (req.method === "GET" && url.pathname === "/api/billing/portal") {
          if (!current) {
            sendJson(res, 401, { error: "Sign in required." });
            return;
          }
          const portal = env.LEMONSQUEEZY_PORTAL_URL?.trim() || null;
          sendJson(res, 200, { url: portal });
          return;
        }

        if (req.method === "POST" && url.pathname === "/api/webhooks/lemonsqueezy") {
          const raw = await readBody(req);
          const secret = env.LEMONSQUEEZY_WEBHOOK_SECRET?.trim() ?? "";
          const signature = req.headers["x-signature"];
          const header = Array.isArray(signature) ? signature[0] : signature;
          if (secret) {
            if (!verifyLemonSignature(raw, header, secret)) {
              sendJson(res, 401, { ok: false });
              return;
            }
          } else if (env.PACKPDF_EXPOSE_MAGIC_LINK !== "1") {
            sendJson(res, 401, { ok: false });
            return;
          }
          let parsed: unknown;
          try {
            parsed = JSON.parse(raw);
          } catch {
            sendJson(res, 400, { ok: false });
            return;
          }
          const applied = book.applyLemonEvent(parsed);
          if (applied) persist();
          sendJson(res, 200, { ok: true, applied });
          return;
        }

        sendJson(res, 404, { error: "Not found." });
      });
    },
  };
}
