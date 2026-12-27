import { useCallback, useEffect, useState } from "react";
import { ArrowRight, Building2, CalendarClock, Check, CircleUserRound, FileCheck2, Plus, UsersRound } from "lucide-react";
import { Link } from "react-router-dom";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { getErrorMessage } from "@/lib/errors";
import { propertyUnitsStatusSummary } from "@/lib/property-display";
import { getWorkspaceOverview, type WorkspaceOverview } from "@/lib/public-workspace-api";
import { useAutoRefresh } from "@/lib/use-auto-refresh";

function formatDate(value?: string) {
  if (!value) return "-";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "-";
  return new Intl.DateTimeFormat("en-NG", { day: "numeric", month: "short" }).format(date);
}

export default function PublicWorkspaceDashboard() {
  const [data, setData] = useState<WorkspaceOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const isAgent = (localStorage.getItem("userRole") || "").toUpperCase() === "AGENT";

  const loadOverview = useCallback(async (input?: { silent?: boolean }) => {
    try {
      if (!input?.silent) setLoading(true);
      const response = await getWorkspaceOverview();
      setData(response);
      setError(null);
    } catch (loadError: unknown) {
      setError(getErrorMessage(loadError, "Failed to load workspace dashboard"));
    } finally {
      if (!input?.silent) setLoading(false);
    }
  }, []);

  useEffect(() => { void loadOverview(); }, [loadOverview]);
  useAutoRefresh(() => loadOverview({ silent: true }), { enabled: Boolean(data), intervalMs: 12000 });

  if (loading) return <div className="mx-auto max-w-7xl space-y-5" aria-busy="true"><div className="h-36 animate-pulse rounded-[28px] bg-white" /><div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{[0, 1, 2, 3].map((item) => <div key={item} className="h-32 animate-pulse rounded-2xl bg-white" />)}</div></div>;
  if (error || !data) return <div className="mx-auto max-w-7xl rounded-2xl border border-rose-200 bg-white p-6 text-sm text-rose-700" role="alert">{error || "Workspace unavailable"}</div>;

  const metrics = [
    { label: "Properties", value: data.summary.propertyCount, hint: "In your workspace", icon: Building2 },
    { label: "Proposed renters", value: data.summary.proposedRenterCount, hint: "Applicants and linked renters", icon: UsersRound },
    { label: "Score requests", value: data.summary.scoreRequestCount, hint: "Rent score reviews", icon: FileCheck2 },
    { label: "Payment schedules", value: data.summary.pendingScheduleCount, hint: "Waiting for confirmation", icon: CalendarClock }
  ];

  return (
    <div className="mx-auto max-w-[1440px] space-y-5 md:space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm font-medium text-[var(--rentsure-blue)]">Your rental operations</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-[-0.035em] text-[#14213d] sm:text-[30px]">Portfolio overview</h1>
          <p className="mt-1.5 max-w-2xl text-sm leading-6 text-[#64718b]">Keep properties, renter reviews, and payment follow-ups moving from one place.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button asChild variant="outline" className="h-10 rounded-xl border-[#dce5f3] bg-white text-[#263754] hover:border-[var(--rentsure-blue)] hover:text-[var(--rentsure-blue)]">
            <Link to="/account/queue"><UsersRound className="mr-2 h-4 w-4" />Link a renter</Link>
          </Button>
          <Button asChild className="h-10 rounded-xl bg-[var(--rentsure-blue)] px-4 text-white shadow-[0_8px_18px_-10px_rgba(18,0,255,.8)] hover:bg-[var(--rentsure-blue-deep)]">
            <Link to="/account/properties"><Plus className="mr-2 h-4 w-4" />Add property</Link>
          </Button>
        </div>
      </div>

      <section aria-label="Portfolio summary" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {metrics.map(({ label, value, hint, icon: Icon }, index) => (
          <article key={label} className={`relative overflow-hidden rounded-2xl border p-4 sm:p-5 ${index === 0 ? "border-[var(--rentsure-blue)] bg-[var(--rentsure-blue)] text-white shadow-[0_18px_32px_-25px_rgba(18,0,255,.9)]" : "border-[#e0e7f2] bg-white text-[#14213d] shadow-[0_8px_24px_-22px_rgba(20,33,61,.35)]"}`}>
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className={`text-sm font-medium ${index === 0 ? "text-white/80" : "text-[#64718b]"}`}>{label}</p>
                <p className="mt-3 text-3xl font-semibold tracking-[-0.04em]">{value}</p>
              </div>
              <span className={`grid h-10 w-10 place-items-center rounded-xl ${index === 0 ? "bg-white/15 text-white" : "bg-[#eef2ff] text-[var(--rentsure-blue)]"}`}><Icon className="h-5 w-5" aria-hidden="true" /></span>
            </div>
            <p className={`mt-3 text-xs ${index === 0 ? "text-white/75" : "text-[#79859a]"}`}>{hint}</p>
          </article>
        ))}
      </section>

      <div className="grid gap-4 xl:grid-cols-[1.15fr_.85fr] xl:gap-5">
        <section className="overflow-hidden rounded-[22px] border border-[#e0e7f2] bg-white shadow-[0_10px_30px_-26px_rgba(20,33,61,.3)]" aria-labelledby="workspace-properties-heading">
          <div className="flex items-center justify-between gap-3 border-b border-[#edf1f7] px-4 py-4 sm:px-5">
            <div><h2 id="workspace-properties-heading" className="text-base font-semibold text-[#14213d]">Properties</h2><p className="mt-0.5 text-xs text-[#79859a]">Your linked homes and units</p></div>
            <Button asChild variant="ghost" size="sm" className="rounded-lg text-[var(--rentsure-blue)] hover:bg-[#f2f5ff]"><Link to="/account/properties">View all <ArrowRight className="ml-1.5 h-4 w-4" /></Link></Button>
          </div>
          {data.properties.length ? <div className="divide-y divide-[#edf1f7]">
            {data.properties.slice(0, 5).map((property) => (
              <Link key={property.id} to="/account/properties" className="group flex items-center gap-3 px-4 py-3.5 transition hover:bg-[#f8faff] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--rentsure-blue)] sm:gap-4 sm:px-5">
                <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-[#edf2ff] text-[var(--rentsure-blue)]"><Building2 className="h-5 w-5" aria-hidden="true" /></span>
                <span className="min-w-0 flex-1"><span className="block truncate text-sm font-semibold text-[#1a2945] group-hover:text-[var(--rentsure-blue)]">{property.summaryLabel}</span><span className="mt-1 block truncate text-xs text-[#748199]">{property.address} · {property.city}, {property.state}</span><span className="mt-1 block text-[11px] text-[#8a95a7]">{propertyUnitsStatusSummary(property.units)}</span></span>
                <span className={`hidden shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-medium sm:inline-flex ${property.isOccupied ? "bg-[#eef8f2] text-[#28764d]" : "bg-[#fff6e8] text-[#95600a]"}`}><span className={`h-1.5 w-1.5 rounded-full ${property.isOccupied ? "bg-[#2f9b63]" : "bg-[#d8972d]"}`} />{property.isOccupied ? "Occupied" : "Available"}</span>
                <ArrowRight className="h-4 w-4 shrink-0 text-[#a5afbf] transition group-hover:translate-x-0.5 group-hover:text-[var(--rentsure-blue)]" aria-hidden="true" />
              </Link>
            ))}
          </div> : <EmptyState icon={Building2} title="No properties yet" body="Add a property to start organizing renter applications and records." action="Add a property" to="/account/properties" />}
        </section>

        <section className="overflow-hidden rounded-[22px] border border-[#e0e7f2] bg-white shadow-[0_10px_30px_-26px_rgba(20,33,61,.3)]" aria-labelledby="workspace-renters-heading">
          <div className="flex items-center justify-between gap-3 border-b border-[#edf1f7] px-4 py-4 sm:px-5">
            <div><h2 id="workspace-renters-heading" className="text-base font-semibold text-[#14213d]">Recent renter activity</h2><p className="mt-0.5 text-xs text-[#79859a]">Latest updates in your workspace</p></div>
            <Button asChild variant="ghost" size="sm" className="rounded-lg text-[var(--rentsure-blue)] hover:bg-[#f2f5ff]"><Link to="/account/queue">Open queue <ArrowRight className="ml-1.5 h-4 w-4" /></Link></Button>
          </div>
          {data.recentRenters.length ? <div className="divide-y divide-[#edf1f7]">
            {data.recentRenters.slice(0, 5).map((item) => (
              <div key={item.id} className="flex items-start gap-3 px-4 py-3.5 sm:px-5">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-[#eaf0ff] text-[var(--rentsure-blue)]"><CircleUserRound className="h-5 w-5" aria-hidden="true" /></span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-[#1a2945]">{item.name}</p>
                  <p className="mt-0.5 truncate text-xs text-[#748199]">{item.propertyName}</p>
                  <p className="mt-1 text-[11px] text-[#929caf]">Added {formatDate(item.createdAt)}</p>
                </div>
                <div className="flex shrink-0 flex-col items-end gap-1.5">
                  <Badge variant="outline" className="border-[#dbe3f1] bg-[#f8faff] text-[10px] font-medium text-[#54627c]">{item.status.replaceAll("_", " ")}</Badge>
                  {item.linkedRentScore ? <span className="text-xs font-semibold text-[#233653]">{item.linkedRentScore.score}<span className="ml-0.5 font-normal text-[#8a95a7]">/900</span></span> : <span className="text-[10px] text-[#929caf]">Score pending</span>}
                </div>
              </div>
            ))}
          </div> : <EmptyState icon={UsersRound} title="No renter activity yet" body="Link a renter to a property to begin a review." action="Link a renter" to="/account/queue" />}
          {isAgent ? <div className="border-t border-[#edf1f7] bg-[#f8faff] px-4 py-3 text-xs text-[#687792] sm:px-5"><Check className="mr-1.5 inline h-3.5 w-3.5 text-[var(--rentsure-blue)]" aria-hidden="true" />Rent scores are visible to linked landlords.</div> : null}
        </section>
      </div>

      <section className="flex flex-col gap-4 overflow-hidden rounded-[22px] bg-[#111f3f] px-5 py-5 text-white sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <div><p className="text-sm font-semibold">Keep your rental process moving</p><p className="mt-1 text-xs leading-5 text-blue-100/75">Review applications, request a score, and record payment schedules from your workspace.</p></div>
        <Button asChild className="shrink-0 rounded-xl bg-white text-[#152449] hover:bg-[#eaf0ff]"><Link to="/account/decisions">Review decisions <ArrowRight className="ml-2 h-4 w-4" /></Link></Button>
      </section>
    </div>
  );
}

function EmptyState({ icon: Icon, title, body, action, to }: { icon: typeof Building2; title: string; body: string; action: string; to: string }) {
  return <div className="flex min-h-48 flex-col items-center justify-center px-5 py-8 text-center"><span className="grid h-11 w-11 place-items-center rounded-xl bg-[#edf2ff] text-[var(--rentsure-blue)]"><Icon className="h-5 w-5" aria-hidden="true" /></span><h3 className="mt-3 text-sm font-semibold text-[#20304d]">{title}</h3><p className="mt-1 max-w-xs text-xs leading-5 text-[#78859b]">{body}</p><Button asChild variant="outline" size="sm" className="mt-4 rounded-lg border-[#dce5f3] text-[var(--rentsure-blue)]"><Link to={to}>{action}</Link></Button></div>;
}
