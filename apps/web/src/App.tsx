import { lazy, Suspense } from "react";
import { PackScreen } from "./packing/PackScreen";

const AccountPage = lazy(() => import("./account/AccountPage").then((module) => ({ default: module.AccountPage })));
const AdminPage = lazy(() => import("./account/AdminPage").then((module) => ({ default: module.AdminPage })));

export function App() {
  const path = window.location.pathname;
  if (path === "/account" || path === "/admin") {
    const Page = path === "/admin" ? AdminPage : AccountPage;
    return (
      <Suspense fallback={<p className="p-6 text-sm">Loading…</p>}>
        <Page />
      </Suspense>
    );
  }
  return <PackScreen />;
}
