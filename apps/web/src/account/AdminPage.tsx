import { useEffect, useState } from "react";
import { AdminList } from "./AdminList";
import type { Plan } from "@packpdf/shared";

export function AdminPage() {
  const [accounts, setAccounts] = useState<{ email: string; plan: Plan }[] | null>(null);
  const [denied, setDenied] = useState(false);

  useEffect(() => {
    void fetch("/api/admin/accounts", { credentials: "same-origin" })
      .then(async (response) => {
        if (response.status === 403 || response.status === 401) {
          setDenied(true);
          return;
        }
        const body = (await response.json()) as { accounts: { email: string; plan: Plan }[] };
        setAccounts(body.accounts);
      })
      .catch(() => setDenied(true));
  }, []);

  return (
    <div className="min-h-screen bg-[#f3efe6]">
      <header className="border-b border-[#e4ddd2]">
        <div className="mx-auto flex max-w-3xl items-center justify-between px-4 py-4">
          <p className="text-lg font-semibold">PackPDF</p>
          <a className="text-sm underline" href="/account">
            Account
          </a>
        </div>
      </header>
      <main className="mx-auto max-w-3xl px-4 py-8">
        <section className="rounded-lg border border-[#e4ddd2] bg-white p-5">
          <h1 className="text-xl font-semibold">Accounts</h1>
          <p className="mt-2 text-sm text-[#5c534c]">Each account is free or Pro. Plan changes come from Lemon Squeezy.</p>
          {denied ? <p className="mt-4 text-sm">This page is for the admin account.</p> : null}
          {accounts ? (
            <div className="mt-4">
              <AdminList accounts={accounts} />
            </div>
          ) : null}
        </section>
      </main>
    </div>
  );
}
