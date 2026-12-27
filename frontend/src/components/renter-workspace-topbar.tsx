import { MessagingShortcut } from "@/components/messaging-shortcut";
import { NotificationBell } from "@/components/notification-bell";
import { useEffect, useState } from "react";
import { House, UserCircle2 } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { useRenterWorkspace } from "@/lib/renter-workspace-context";

function getGreeting() {
  const hour = new Date().getHours();
  return hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
}

export function RenterWorkspaceTopbar() {
  const nav = useNavigate();
  const userName = localStorage.getItem("userName") || "RentSure renter";
  const { data } = useRenterWorkspace();
  const photoUrl = data?.profile.passportPhoto?.viewUrl || "";
  const [photoFailed, setPhotoFailed] = useState(false);
  const [localDate, setLocalDate] = useState("");
  useEffect(() => setPhotoFailed(false), [photoUrl]);
  useEffect(() => {
    setLocalDate(new Intl.DateTimeFormat("en-NG", { timeZone: "Africa/Lagos", weekday: "short", day: "numeric", month: "short" }).format(new Date()));
  }, []);

  return (
    <header className="sticky top-0 z-30 border-b border-[#e2e9f4] bg-[#f4f7fc]/95 backdrop-blur">
      <div className="flex min-h-[76px] items-center justify-between gap-3 px-4 sm:px-5 md:px-7">
        <div className="min-w-0">
          <p className="truncate text-base font-semibold tracking-tight text-[#14213d] sm:text-lg">{getGreeting()}, {userName.split(" ")[0]}</p>
          <p className="mt-0.5 flex items-center gap-1.5 text-xs text-[#64718b]"><House className="h-3.5 w-3.5 text-[var(--rentsure-blue)]" aria-hidden="true" />Your renter workspace</p>
        </div>
        <div className="flex shrink-0 items-center gap-2 sm:gap-3">
          {localDate ? <span className="hidden rounded-full border border-[#dfe7f5] bg-white px-3.5 py-2 text-xs font-medium text-[#4d5b76] sm:inline-flex">{localDate}</span> : null}
          <MessagingShortcut />
          <NotificationBell />
          <Button variant="ghost" className="rounded-full px-1.5 sm:px-2" onClick={() => nav("/account/renter/profile")} title="My profile">
            <Avatar className="h-9 w-9 rounded-full ring-2 ring-white">
              {photoUrl && !photoFailed ? <AvatarImage src={photoUrl} alt={userName} className="object-cover" onError={() => setPhotoFailed(true)} /> : null}
              <AvatarFallback className="rounded-full bg-[var(--rentsure-blue)] text-sm font-semibold text-white">{userName.charAt(0).toUpperCase()}</AvatarFallback>
            </Avatar>
            <div className="ml-2 hidden text-left md:block">
              <div className="text-[11px] text-[#6b7890]">Renter</div>
              <div className="max-w-40 truncate text-xs font-semibold text-[#14213d]">{userName}</div>
            </div>
            <UserCircle2 className="ml-1 h-4 w-4 text-[var(--rentsure-blue)] md:hidden" aria-hidden="true" />
          </Button>
        </div>
      </div>
    </header>
  );
}
