import { MessagingShortcut } from "@/components/messaging-shortcut";
import { NotificationBell } from "@/components/notification-bell";
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Menu, User } from "lucide-react";
import { Button } from "@/components/ui/button";
import { getStoredUserRole, isAdminPortalRole } from "@/lib/roles";

export function Topbar({ onMenu }: { onMenu?: () => void }) {
  const nav = useNavigate();
  const [ngTime, setNgTime] = useState("");
  const userName = localStorage.getItem("userName") || "User";
  const role = getStoredUserRole();
  const userRole = role.toLowerCase();
  const isAdmin = isAdminPortalRole(role);

  useEffect(() => {
    const update = () => {
      const formatter = new Intl.DateTimeFormat("en-NG", {
        timeZone: "Africa/Lagos",
        hour: "2-digit",
        minute: "2-digit",
        hour12: false,
        weekday: "short",
        day: "2-digit",
        month: "short"
      });
      setNgTime(formatter.format(new Date()));
    };

    update();
    const timer = setInterval(update, 30000);
    return () => clearInterval(timer);
  }, []);

  const greeting = new Date().getHours() < 12 ? "Good morning" : new Date().getHours() < 17 ? "Good afternoon" : "Good evening";

  return (
    <header className="sticky top-0 z-30 border-b border-[#e2e9f4] bg-[#f4f7fc]/95 backdrop-blur">
      <div className="flex min-h-[76px] items-center justify-between gap-3 px-4 sm:px-5 md:px-7">
        <div className="flex items-center gap-3">
          <div className="md:hidden">
            <Button variant="ghost" size="icon" className="md:hidden" onClick={onMenu}>
              <Menu className="h-5 w-5" />
            </Button>
          </div>

          <div className="min-w-0">
            <div className="truncate text-base font-semibold tracking-tight text-[#14213d] sm:text-lg">{greeting}, {userName.split(" ")[0]}</div>
            <div className="text-xs text-[#64718b]">{isAdmin ? "RentSure operations workspace" : "RentSure staff workspace"}</div>
          </div>
        </div>

        <div className="flex items-center gap-2 sm:gap-3">
          {isAdmin ? <MessagingShortcut path="/app/messages" /> : null}
          {isAdmin ? <NotificationBell historyPath="/app/notifications" /> : null}
          <div className="hidden flex-col items-end rounded-full border border-[#dfe7f5] bg-white px-3.5 py-2 sm:flex">
            <span className="text-[11px] text-[#79859a]">Nigeria time</span>
            <span className="text-xs font-semibold leading-tight text-[var(--rentsure-blue)]">{ngTime}</span>
          </div>

          <Button
            variant="ghost"
            className="rounded-full flex items-center gap-2 px-1.5 sm:px-2"
            onClick={() => nav("/app/profile")}
            title="My Profile"
          >
              <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[var(--rentsure-blue)] text-sm font-semibold text-white ring-2 ring-white">
              {userName.charAt(0).toUpperCase()}
            </div>
            <div className="hidden text-left md:block">
              <div className="text-[11px] text-[#6b7890] capitalize">{userRole}</div>
              <div className="max-w-40 truncate text-xs font-semibold text-[#14213d]">{userName}</div>
            </div>
            <User className="ml-1 h-4 w-4 text-[var(--rentsure-blue)] md:hidden" />
          </Button>
        </div>
      </div>
    </header>
  );
}
