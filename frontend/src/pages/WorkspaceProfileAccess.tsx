import { useEffect, useState } from "react";
import { ShieldCheck, UserRoundPlus } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { getErrorMessage } from "@/lib/errors";
import { formatDate, rentScoreBandLabel } from "@/lib/renter-workspace-presenters";
import { getSharedRenterProfile, getWorkspaceProfileAccessRequests, requestWorkspaceRenterProfileAccess, type SharedRenterProfile, type WorkspaceProfileAccessRequest } from "@/lib/public-workspace-api";
import { toast } from "sonner";

export default function WorkspaceProfileAccess() {
  const [items, setItems] = useState<WorkspaceProfileAccessRequest[]>([]);
  const [renterEmail, setRenterEmail] = useState("");
  const [reason, setReason] = useState("");
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [openingId, setOpeningId] = useState<string | null>(null);
  const [sharedProfile, setSharedProfile] = useState<SharedRenterProfile | null>(null);

  async function refresh() {
    try {
      setLoading(true);
      setItems((await getWorkspaceProfileAccessRequests()).items);
    } catch (error: unknown) {
      toast.error(getErrorMessage(error, "Could not load profile access requests"));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { void refresh(); }, []);

  async function submitRequest(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    try {
      setSubmitting(true);
      await requestWorkspaceRenterProfileAccess({ renterEmail, reason });
      toast.success("Request submitted. If the email matches an active renter, they can review it in RentSure.");
      setRenterEmail("");
      setReason("");
      await refresh();
    } catch (error: unknown) {
      toast.error(getErrorMessage(error, "Could not submit profile access request"));
    } finally {
      setSubmitting(false);
    }
  }

  async function openProfile(requestId: string) {
    try {
      setOpeningId(requestId);
      setSharedProfile(await getSharedRenterProfile(requestId));
    } catch (error: unknown) {
      toast.error(getErrorMessage(error, "Profile access is unavailable"));
      await refresh();
    } finally {
      setOpeningId(null);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[var(--rentsure-blue)]">RentSure profiles</p>
        <h1 className="mt-2 text-2xl font-bold tracking-tight text-slate-950">Profile access</h1>
        <p className="mt-1 text-sm text-slate-600">Ask a renter for permission to view their profile. They choose whether to approve, and can revoke access at any time.</p>
      </div>

      <Card className="border-slate-200 shadow-sm">
        <CardHeader><CardTitle className="flex items-center gap-2 text-lg"><UserRoundPlus className="h-5 w-5 text-[var(--rentsure-blue)]" />Request renter access</CardTitle></CardHeader>
        <CardContent>
          <form onSubmit={(event) => void submitRequest(event)} className="grid gap-4 lg:grid-cols-[1fr_1.4fr_auto] lg:items-end">
            <div className="space-y-2"><Label htmlFor="renter-email">Renter email</Label><Input id="renter-email" type="email" required value={renterEmail} onChange={(event) => setRenterEmail(event.target.value)} placeholder="renter@example.com" /></div>
            <div className="space-y-2"><Label htmlFor="access-reason">Reason for access</Label><Textarea id="access-reason" required minLength={5} maxLength={500} value={reason} onChange={(event) => setReason(event.target.value)} placeholder="Tell the renter which application or property this is for." className="min-h-10" /></div>
            <Button type="submit" disabled={submitting} className="bg-[var(--rentsure-blue)] hover:bg-[var(--rentsure-blue-deep)]">{submitting ? "Submitting..." : "Send request"}</Button>
          </form>
          <p className="mt-3 text-xs text-slate-500">A profile is only shown after the renter approves. Access expires after 30 days. Searching does not reveal whether an email belongs to an account.</p>
        </CardContent>
      </Card>

      <Card className="border-slate-200 shadow-sm">
        <CardHeader className="flex flex-row items-center justify-between gap-3"><CardTitle className="text-lg">Requests and history</CardTitle><Button variant="outline" size="sm" onClick={() => void refresh()} disabled={loading}>{loading ? "Refreshing..." : "Refresh"}</Button></CardHeader>
        <CardContent className="space-y-3">
          {items.length ? items.map((item) => <div key={item.id} className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
            <div><div className="flex items-center gap-2"><p className="font-semibold text-slate-950">{item.renter.name}</p><Badge variant="outline">{item.status.toLowerCase()}</Badge></div><p className="mt-1 text-sm text-slate-600">{item.reason}</p><p className="mt-1 text-xs text-slate-500">Requested {formatDate(item.requestedAt)}{item.expiresAt ? ` · expires ${formatDate(item.expiresAt)}` : ""}{item.lastAccessedAt ? ` · last viewed ${formatDate(item.lastAccessedAt)}` : ""}</p></div>
            {item.status === "APPROVED" ? <Button variant="outline" size="sm" disabled={openingId === item.id} onClick={() => void openProfile(item.id)}>{openingId === item.id ? "Opening..." : "View shared profile"}</Button> : null}
          </div>) : <p className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-4 text-sm text-slate-600">{loading ? "Loading requests..." : "No profile access requests yet."}</p>}
        </CardContent>
      </Card>

      {sharedProfile ? <Card className="border-[var(--rentsure-blue-soft)] bg-[linear-gradient(135deg,#fff,#f5f8ff)] shadow-sm"><CardHeader className="flex flex-row items-start justify-between gap-3"><div><CardTitle className="text-xl">Shared renter profile</CardTitle><p className="mt-1 text-sm text-slate-600">Access expires {formatDate(sharedProfile.expiresAt)}. Use this information only for the stated rental application.</p></div><Button variant="ghost" size="sm" onClick={() => setSharedProfile(null)}>Close</Button></CardHeader><CardContent className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">{[["Renter", sharedProfile.renter.name], ["Email", sharedProfile.renter.email], ["Phone", sharedProfile.renter.phone], ["Location", [sharedProfile.renter.city, sharedProfile.renter.state].filter(Boolean).join(", ") || "Not provided"]].map(([label, value]) => <div key={label} className="rounded-xl border border-slate-200 bg-white p-3"><p className="text-xs text-slate-500">{label}</p><p className="mt-1 break-words text-sm font-medium text-slate-900">{value}</p></div>)}</div>
        <div className="grid gap-4 lg:grid-cols-2"><div className="rounded-xl border border-slate-200 bg-white p-4"><p className="text-sm font-semibold">Rent Score</p><p className="mt-2 text-3xl font-bold">{sharedProfile.rentScore.summary.score}<span className="ml-1 text-base font-medium text-slate-400">/{sharedProfile.rentScore.summary.maxScore}</span></p><Badge variant="outline" className="mt-2">{rentScoreBandLabel(sharedProfile.rentScore.summary.scoreBand as "STRONG" | "STABLE" | "WATCH" | "RISK")}</Badge><div className="mt-3 space-y-2">{sharedProfile.rentScore.breakdown.map((factor) => <div key={factor.ruleId} className="flex justify-between gap-3 border-t border-slate-100 pt-2 text-sm"><span>{factor.name}</span><span className="font-semibold">{factor.contribution > 0 ? "+" : ""}{factor.contribution}</span></div>)}</div></div><div className="rounded-xl border border-slate-200 bg-white p-4"><p className="text-sm font-semibold">Identity and rental activity</p><p className="mt-2 flex items-center gap-2 text-sm"><ShieldCheck className="h-4 w-4 text-[var(--rentsure-blue)]" />Identity: {sharedProfile.renter.identity.status.replaceAll("_", " ")}</p><p className="mt-2 text-xs text-slate-500">Identity type: {sharedProfile.renter.identity.verificationType || "Not available"}{sharedProfile.renter.identity.verifiedAt ? ` · verified ${formatDate(sharedProfile.renter.identity.verifiedAt)}` : ""}</p><div className="mt-4 space-y-2">{sharedProfile.rentalActivity.map((activity) => <div key={activity.id} className="rounded-lg bg-slate-50 p-3 text-sm"><p className="font-medium">{activity.property.name}</p><p className="text-xs text-slate-500">{[activity.property.city, activity.property.state].filter(Boolean).join(", ")} · {activity.decision || activity.status.replaceAll("_", " ")}</p></div>)}{sharedProfile.rentalActivity.length === 0 ? <p className="text-sm text-slate-500">No linked rental activity is available.</p> : null}</div></div></div>
      </CardContent></Card> : null}
    </div>
  );
}
