import type { Plan } from "@packpdf/shared";

export function AdminList({ accounts }: { accounts: { email: string; plan: Plan }[] }) {
  return (
    <table className="w-full text-left text-sm">
      <caption className="sr-only">Accounts and plans</caption>
      <thead>
        <tr className="border-b border-[#e4ddd2]">
          <th className="py-2 font-medium">Email</th>
          <th className="py-2 font-medium">Plan</th>
        </tr>
      </thead>
      <tbody>
        {accounts.map((account) => (
          <tr key={account.email} className="border-b border-[#f0ebe3]">
            <td className="py-2">{account.email}</td>
            <td className="py-2">{account.plan === "pro" ? "Pro" : "Free"}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
