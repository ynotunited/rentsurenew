import { Bell, Building2, ClipboardCheck, CreditCard, LayoutDashboard, LogOut, Mail, ShieldCheck, UserRound, UsersRound } from "lucide-react";
import { NavLink, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { clearAuthSession } from "@/lib/api";
import { BrandLogo } from "@/components/BrandLogo";

const baseItems = [
  { label: "Dashboard", to: "/account/dashboard", icon: LayoutDashboard },
  { label: "Properties", to: "/account/properties", icon: Building2 },
  { label: "Link tenant", to: "/account/queue", icon: UsersRound },
  { label: "Decisions", to: "/account/decisions", icon: ClipboardCheck },
  { label: "Payments", to: "/account/payments", icon: CreditCard },
  { label: "Profile access", to: "/account/profile-access", icon: ShieldCheck },
  { label: "Notifications", to: "/account/notifications", icon: Bell },
  { label: "Profile", to: "/account/profile", icon: UserRound }
];

export function PublicWorkspaceSidebar() {
  const nav = useNavigate();
  const userRole = (localStorage.getItem("userRole") || "LANDLORD").toUpperCase();
  const items = userRole === "LANDLORD"
    ? [...baseItems.slice(0, 5), { label: "Messages", to: "/account/messages", icon: Mail }, ...baseItems.slice(5)]
    : baseItems;

  function logout() {
    clearAuthSession();
    toast.success("Logged out");
    nav("/login");
  }

  return (
    <div className="flex h-full min-h-0 w-full flex-col items-center rounded-[26px] border border-[#e2e9f4] bg-white px-2 py-3 shadow-[0_10px_30px_-24px_rgba(15,35,75,.35)]">
      <a href="/account/dashboard" aria-label="RentSure dashboard" className="mb-5 grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-[var(--rentsure-blue-soft)] ring-1 ring-[var(--rentsure-blue-soft)]">
        <BrandLogo markOnly size="sm" className="scale-[0.66]" />
      </a>
      <nav aria-label="Workspace" className="flex min-h-0 w-full flex-1 flex-col items-center gap-2 overflow-y-auto overscroll-contain">
        {items.map(({ label, to, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            title={label}
            aria-label={label}
            className={({ isActive }) => `group grid h-11 w-11 place-items-center rounded-2xl transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--rentsure-blue)] focus-visible:ring-offset-2 ${isActive ? "bg-[var(--rentsure-blue)] text-white shadow-[0_8px_18px_-10px_rgba(18,0,255,.8)]" : "text-slate-500 hover:bg-[var(--rentsure-blue-soft)] hover:text-[var(--rentsure-blue)]"}`}
          >
            <Icon className="h-[19px] w-[19px]" strokeWidth={1.8} aria-hidden="true" />
          </NavLink>
        ))}
      </nav>
      <button type="button" onClick={logout} title="Log out" aria-label="Log out" className="mt-3 grid h-11 w-11 shrink-0 place-items-center rounded-2xl text-slate-500 transition hover:bg-rose-50 hover:text-rose-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500 focus-visible:ring-offset-2">
        <LogOut className="h-[19px] w-[19px]" strokeWidth={1.8} aria-hidden="true" />
      </button>
    </div>
  );
}
