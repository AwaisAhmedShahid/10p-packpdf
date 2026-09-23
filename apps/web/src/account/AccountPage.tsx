import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useEffect, useState, type FormEvent } from "react";
import { checkoutHref } from "./checkout";

interface SessionBody {
  email: string;
  role: "admin" | "user";
  plan: "free" | "pro";
}

export function AccountPage() {
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [devLink, setDevLink] = useState<string | null>(null);
  const [session, setSession] = useState<SessionBody | null>(null);
  const [portalNote, setPortalNote] = useState("");
  const yearly = checkoutHref("yearly");
  const monthly = checkoutHref("monthly");

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("error") === "link") {
      setMessage("That sign-in link has expired or was already used.");
    }
    void fetch("/api/session", { credentials: "same-origin" })
      .then(async (response) => {
        if (!response.ok) return;
        setSession((await response.json()) as SessionBody);
      })
      .catch(() => undefined);
  }, []);

  async function requestLink(event: FormEvent) {
    event.preventDefault();
    setDevLink(null);
    setMessage("");
    const response = await fetch("/api/auth/magic-link", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ email }),
    });
    const body = (await response.json()) as { ok?: boolean; error?: string; devLink?: string };
    if (!response.ok || !body.ok) {
      setMessage(body.error ?? "The sign-in link could not be created.");
      return;
    }
    if (body.devLink) {
      setDevLink(body.devLink);
      setMessage("No mail server is configured. Open this sign-in link on this computer.");
      return;
    }
    setMessage("If this installation can send mail, the link is on its way.");
  }

  async function openPortal() {
    const response = await fetch("/api/billing/portal", { credentials: "same-origin" });
    if (!response.ok) {
      setPortalNote("Sign in before opening the customer portal.");
      return;
    }
    const body = (await response.json()) as { url?: string | null };
    if (!body.url) {
      setPortalNote("Lemon Squeezy test-mode keys are not configured. Packing still works.");
      return;
    }
    window.location.assign(body.url);
  }

  return (
    <div className="min-h-screen bg-[#f3efe6]">
      <header className="border-b border-[#e4ddd2]">
        <div className="mx-auto flex max-w-3xl items-center justify-between px-4 py-4">
          <a className="text-lg font-semibold" href="/">
            PackPDF
          </a>
          <a className="text-sm underline" href="/">
            Back to packing
          </a>
        </div>
      </header>
      <main className="mx-auto max-w-3xl space-y-6 px-4 py-8">
        <section className="rounded-lg border border-[#e4ddd2] bg-white p-5">
          <h1 className="text-xl font-semibold">Account</h1>
          <p className="mt-2 text-sm text-[#5c534c]">
            Sign-in is a magic link for the admin and the test user. Images are not part of this page.
          </p>
          {session ? (
            <div className="mt-4 space-y-3 text-sm">
              <p>
                Signed in as {session.email}. Plan: {session.plan === "pro" ? "Pro" : "Free"}.
              </p>
              {session.role === "admin" ? (
                <a className="inline-flex underline" href="/admin">
                  Admin status
                </a>
              ) : null}
              <form method="post" action="/api/auth/sign-out">
                <Button type="submit" variant="outline">
                  Sign out
                </Button>
              </form>
            </div>
          ) : (
            <form className="mt-4 space-y-3" onSubmit={(event) => void requestLink(event)}>
              <div className="space-y-1">
                <Label htmlFor="email">Email</Label>
                <Input
                  id="email"
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  required
                />
              </div>
              <Button type="submit">Email me a sign-in link</Button>
            </form>
          )}
          {message ? <p className="mt-3 text-sm">{message}</p> : null}
          {devLink ? (
            <a className="mt-2 inline-flex text-sm font-medium text-[#0f6b4c] underline" href={devLink}>
              Open sign-in link
            </a>
          ) : null}
        </section>

        <section className="rounded-lg border border-[#e4ddd2] bg-white p-5">
          <h2 className="text-lg font-semibold">Pro</h2>
          <p className="mt-2 text-sm text-[#5c534c]">Yearly is $60, which is $5 a month, billed once. Monthly is $8.</p>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <PlanCard title="Yearly" price="$60/year" href={yearly} featured />
            <PlanCard title="Monthly" price="$8/month" href={monthly} />
          </div>
          {session ? (
            <div className="mt-4">
              <Button type="button" variant="outline" onClick={() => void openPortal()}>
                Customer portal
              </Button>
              {portalNote ? <p className="mt-2 text-sm">{portalNote}</p> : null}
            </div>
          ) : null}
        </section>
      </main>
    </div>
  );
}

function PlanCard({ title, price, href, featured = false }: { title: string; price: string; href: string | null; featured?: boolean }) {
  return (
    <div className={`rounded-md border p-4 ${featured ? "border-[#0f6b4c]" : "border-[#e4ddd2]"}`}>
      <p className="text-sm text-[#6b625a]">{featured ? "Shown first" : "One month"}</p>
      <p className="mt-1 font-medium">
        {title} · {price}
      </p>
      {href ? (
        <a className="mt-3 inline-flex text-sm font-medium text-[#0f6b4c] underline" href={href}>
          Continue to Lemon Squeezy
        </a>
      ) : (
        <p className="mt-3 text-sm text-[#6b625a]">Lemon Squeezy test-mode checkout is not configured. Packing still works.</p>
      )}
    </div>
  );
}
