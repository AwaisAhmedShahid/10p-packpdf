import { BrandMark } from "@/components/ui/BrandMark";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ThemeToggle } from "@/theme/ThemeToggle";
import { AlertTriangle, Lock, RefreshCw, ShieldCheck, ShieldX } from "lucide-react";
import { useState, type FormEvent, type ReactNode } from "react";
import { useAuth } from "./AuthProvider";

function MicrosoftLogo() {
  return (
    <svg className="h-4 w-4 shrink-0" viewBox="0 0 21 21" aria-hidden="true">
      <rect x="1" y="1" width="9" height="9" fill="#F25022" />
      <rect x="11" y="1" width="9" height="9" fill="#7FBA00" />
      <rect x="1" y="11" width="9" height="9" fill="#00A4EF" />
      <rect x="11" y="11" width="9" height="9" fill="#FFB900" />
    </svg>
  );
}

function AuthShell({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <header className="border-b border-border/80 bg-surface/80 backdrop-blur">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-2.5">
            <BrandMark className="h-8 w-8" />
            <div>
              <p className="text-sm font-semibold tracking-tight text-foreground">10Pearls PackPDF</p>
              <p className="text-xs text-foreground-muted">Internal PDF Utility</p>
            </div>
          </div>
          <ThemeToggle />
        </div>
      </header>
      <main className="flex flex-1 items-center justify-center px-4 py-10 sm:px-6">{children}</main>
      <footer className="border-t border-border/60 py-4 text-center text-xs text-foreground-muted">
        10Pearls Internal Tool · Your images stay on your device.
      </footer>
    </div>
  );
}

export function AuthGate({ children }: { children: ReactNode }) {
  const { status, rejection, error, config, signIn, switchAccount, devSignIn } = useAuth();
  const [devEmail, setDevEmail] = useState(`employee@${config.allowedDomain}`);
  const [devName, setDevName] = useState("10Pearls Employee");
  const [devGuest, setDevGuest] = useState(false);

  if (status === "authenticated") {
    return <>{children}</>;
  }

  if (status === "loading") {
    return (
      <AuthShell>
        <div className="w-full max-w-md rounded-2xl border border-border bg-surface p-8 text-center shadow-sm">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-brand-soft text-brand">
            <RefreshCw className="h-5 w-5 animate-spin" aria-hidden="true" />
          </div>
          <h1 className="mt-4 text-lg font-semibold">Checking 10Pearls session…</h1>
          <p className="mt-2 text-sm text-foreground-muted">Verifying your Microsoft Entra ID sign-in.</p>
        </div>
      </AuthShell>
    );
  }

  if (status === "misconfigured") {
    return (
      <AuthShell>
        <div
          role="alert"
          className="w-full max-w-lg rounded-2xl border border-warning/40 bg-surface p-6 shadow-sm sm:p-8"
        >
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-warning-soft text-warning">
              <AlertTriangle className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h1 className="text-lg font-semibold">Microsoft Entra ID setup required</h1>
              <p className="mt-1 text-sm text-foreground-muted">
                This deployment cannot start until the 10Pearls single-tenant Entra ID application values are configured.
              </p>
            </div>
          </div>
          <div className="mt-5 rounded-xl border border-border bg-surface-muted p-4 text-xs">
            <p className="font-medium text-foreground">Missing or invalid environment variables:</p>
            <ul className="mt-2 list-disc space-y-1 pl-5 font-mono text-foreground-muted">
              {config.missingFields.map((field) => (
                <li key={field}>{field}</li>
              ))}
            </ul>
          </div>
          <p className="mt-4 text-xs text-foreground-muted">
            See <code className="rounded bg-surface-muted px-1.5 py-0.5">docs/azure-deployment.md</code> for Azure Entra
            ID App Registration and Static Web Apps configuration steps.
          </p>
        </div>
      </AuthShell>
    );
  }

  if (status === "denied") {
    return (
      <AuthShell>
        <div
          role="alert"
          className="w-full max-w-md rounded-2xl border border-danger/30 bg-surface p-6 shadow-sm sm:p-8"
        >
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-danger-soft text-danger">
            <ShieldX className="h-6 w-6" aria-hidden="true" />
          </div>
          <h1 className="mt-4 text-xl font-semibold tracking-tight">Access restricted to 10Pearls</h1>
          <p className="mt-2 text-sm leading-relaxed text-foreground-muted">
            {rejection?.message ??
              `Only verified @${config.allowedDomain} Microsoft accounts can use 10Pearls PackPDF.`}
          </p>
          <div className="mt-6 flex flex-col gap-3">
            <Button type="button" variant="accent" className="w-full" onClick={() => void switchAccount()}>
              <MicrosoftLogo />
              Switch Microsoft account
            </Button>
          </div>
        </div>
      </AuthShell>
    );
  }

  function handleDevSubmit(event: FormEvent) {
    event.preventDefault();
    devSignIn(devEmail, { name: devName, isGuest: devGuest });
  }

  return (
    <AuthShell>
      <div className="w-full max-w-md rounded-2xl border border-border bg-surface p-6 shadow-sm sm:p-8">
        <div className="flex items-center gap-3">
          <BrandMark className="h-11 w-11 shrink-0" />
          <div>
            <span className="inline-flex items-center gap-1 rounded-full bg-brand-soft px-2.5 py-0.5 text-[11px] font-medium text-brand">
              <Lock className="h-3 w-3" aria-hidden="true" />
              @{config.allowedDomain} SSO
            </span>
            <h1 className="mt-1 text-xl font-semibold tracking-tight">10Pearls PackPDF</h1>
          </div>
        </div>

        <p className="mt-4 text-sm leading-relaxed text-foreground-muted">
          Pack invoice and receipt photos into clean, print-ready PDFs directly in your browser. Free for all{" "}
          <span className="font-medium text-foreground">@{config.allowedDomain}</span> team members.
        </p>

        <div className="mt-5 rounded-xl border border-border bg-surface-muted/70 p-3.5 text-xs text-foreground-muted">
          <div className="flex items-start gap-2.5">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-brand" aria-hidden="true" />
            <div>
              <p className="font-medium text-foreground">Your images stay on your device.</p>
              <p className="mt-0.5">
                Microsoft SSO only verifies your work email. Files are never uploaded to any server.
              </p>
            </div>
          </div>
        </div>

        {error ? (
          <p role="alert" className="mt-4 rounded-lg border border-danger/30 bg-danger-soft px-3 py-2 text-xs text-danger">
            {error}
          </p>
        ) : null}

        {!config.devAuthBypass ? (
          <Button type="button" variant="accent" className="mt-6 h-11 w-full" onClick={() => void signIn()}>
            <MicrosoftLogo />
            Sign in with Microsoft (@{config.allowedDomain})
          </Button>
        ) : (
          <form className="mt-6 space-y-3 rounded-xl border border-dashed border-brand/40 bg-brand-soft/40 p-4" onSubmit={handleDevSubmit}>
            <p className="text-xs font-semibold uppercase tracking-wider text-brand">Local Dev SSO Simulator</p>
            <div className="space-y-1">
              <Label htmlFor="dev-sso-email">Microsoft email</Label>
              <Input
                id="dev-sso-email"
                type="email"
                value={devEmail}
                onChange={(event) => setDevEmail(event.target.value)}
                required
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="dev-sso-name">Display name</Label>
              <Input
                id="dev-sso-name"
                type="text"
                value={devName}
                onChange={(event) => setDevName(event.target.value)}
              />
            </div>
            <label className="flex items-center gap-2 text-xs text-foreground-muted">
              <input
                type="checkbox"
                checked={devGuest}
                onChange={(event) => setDevGuest(event.target.checked)}
                className="h-4 w-4 rounded border-border accent-brand"
              />
              Simulate external B2B guest account
            </label>
            <Button type="submit" variant="accent" className="w-full">
              <MicrosoftLogo />
              Sign in with Microsoft (Dev)
            </Button>
          </form>
        )}
      </div>
    </AuthShell>
  );
}
