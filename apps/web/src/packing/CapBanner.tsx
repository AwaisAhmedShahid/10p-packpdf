import type { Plan } from "@packpdf/shared";
import { capNotice } from "./cap";

export function CapBanner({ readyCount, plan }: { readyCount: number; plan: Plan }) {
  const notice = capNotice(readyCount, plan);
  if (!notice) return null;
  return (
    <div role="alert" className="rounded-md border border-[#e2c7a4] bg-[#fff7ec] p-4 text-sm text-[#5c3b12]">
      <p>{notice}</p>
      {plan === "free" ? (
        <a className="mt-3 inline-flex font-medium text-[#0f6b4c] underline" href="/account">
          Subscribe
        </a>
      ) : null}
    </div>
  );
}
