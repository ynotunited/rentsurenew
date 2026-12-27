import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import { getErrorMessage } from "@/lib/errors";
import { listAdminPaymentTransactions, listAdminRefundRequests, updateAdminRefundRequest, type AdminRefundRequest, type PaymentTransaction } from "@/lib/payment-transactions";

function dateLabel(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : date.toLocaleString();
}

function RefundReviewRow({ item, onUpdated }: { item: AdminRefundRequest; onUpdated: () => void }) {
  const [providerReference, setProviderReference] = useState(item.providerReference || "");
  const [adminNote, setAdminNote] = useState(item.adminNote || "");
  const [saving, setSaving] = useState(false);
  async function act(action: "PROCESSING" | "REFUNDED" | "FAILED" | "DECLINED") {
    setSaving(true);
    try {
      await updateAdminRefundRequest({ id: item.id, action, providerReference: providerReference.trim() || undefined, adminNote: adminNote.trim() || undefined });
      toast.success(action === "REFUNDED" ? "Refund marked confirmed" : `Refund marked ${action.toLowerCase()}`);
      onUpdated();
    } catch (error) { toast.error(getErrorMessage(error, "Could not update refund request")); }
    finally { setSaving(false); }
  }

  return <div className="space-y-3 rounded-xl border border-slate-200 p-4">
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div><p className="font-semibold text-slate-900">{item.requestedBy.name} <span className="font-normal text-muted-foreground">· {item.requestedBy.type.toLowerCase()}</span></p><p className="text-sm text-muted-foreground">{item.requestedBy.email} · {item.payment.reference}</p></div>
      <Badge variant={item.status === "REFUNDED" ? "default" : "outline"}>{item.status.replaceAll("_", " ")}</Badge>
    </div>
    <p className="text-sm"><span className="font-medium">Reason:</span> {item.reason}</p>
    <p className="text-xs text-muted-foreground">Requested {dateLabel(item.requestedAt)} · {item.payment.provider.replaceAll("_", " ")} · ₦{item.payment.amountNgn.toLocaleString("en-NG")}</p>
    {(item.status === "REQUESTED" || item.status === "FAILED") && <div className="grid gap-3 md:grid-cols-2">
      <label className="space-y-1 text-sm font-medium">Provider refund reference<Input value={providerReference} onChange={(event) => setProviderReference(event.target.value)} maxLength={160} placeholder="Reference from payment provider" /></label>
      <label className="space-y-1 text-sm font-medium">Admin note<Textarea value={adminNote} onChange={(event) => setAdminNote(event.target.value)} maxLength={500} placeholder="Review note" /></label>
    </div>}
    {item.status === "PROCESSING" && <div className="space-y-3">
      <p className="text-sm text-muted-foreground">Reference: <span className="font-mono text-slate-800">{item.providerReference}</span>. Confirm this against the payment provider before marking refunded.</p>
      <label className="block space-y-1 text-sm font-medium">Admin note<Textarea value={adminNote} onChange={(event) => setAdminNote(event.target.value)} maxLength={500} placeholder="Provider status or failure reason" /></label>
    </div>}
    {(item.status === "REQUESTED" || item.status === "FAILED") && <div className="flex flex-wrap gap-2"><Button size="sm" disabled={saving || providerReference.trim().length < 3} onClick={() => void act("PROCESSING")}>{saving ? "Saving…" : "Record processing"}</Button>{item.status === "REQUESTED" && <Button size="sm" variant="outline" disabled={saving || adminNote.trim().length < 5} onClick={() => void act("DECLINED")}>Decline request</Button>}</div>}
    {item.status === "PROCESSING" && <div className="flex flex-wrap gap-2"><Button size="sm" disabled={saving} onClick={() => void act("REFUNDED")}>{saving ? "Saving…" : "Confirm refund"}</Button><Button size="sm" variant="outline" disabled={saving || adminNote.trim().length < 5} onClick={() => void act("FAILED")}>Mark failed</Button></div>}
    {(item.status === "REFUNDED" || item.status === "DECLINED") && <p className="text-sm text-muted-foreground">{item.status === "REFUNDED" ? `Confirmed ${dateLabel(item.refundedAt || "")}` : "Request declined"}{item.adminNote ? ` · ${item.adminNote}` : ""}</p>}
  </div>;
}

export default function AdminPaymentTransactionsPage() {
  const [items, setItems] = useState<PaymentTransaction[]>([]);
  const [refunds, setRefunds] = useState<AdminRefundRequest[]>([]);
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("ALL");
  const [loading, setLoading] = useState(true);
  const load = useCallback(async () => {
    try {
      const [payments, refundRequests] = await Promise.all([listAdminPaymentTransactions(), listAdminRefundRequests()]);
      setItems(payments.items);
      setRefunds(refundRequests.items);
    } catch (error) { toast.error(getErrorMessage(error, "Could not load payment administration data")); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { void load(); }, [load]);
  const statuses = useMemo(() => Array.from(new Set(items.map((item) => item.status))).sort(), [items]);
  const filtered = useMemo(() => {
    const search = query.trim().toLowerCase();
    return items.filter((item) => (status === "ALL" || item.status === status) && (!search || [item.reference, item.gatewayReference || "", item.account.name, item.account.email, item.renter?.name || "", item.renter?.email || "", item.property?.name || ""].some((value) => value.toLowerCase().includes(search))));
  }, [items, query, status]);
  const totalConfirmed = filtered.filter((item) => item.status === "SUCCEEDED").reduce((sum, item) => sum + item.amountNgn, 0);

  return <div className="space-y-6">
    <div><p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[var(--rentsure-blue)]">Admin</p><h1 className="mt-2 text-2xl font-bold tracking-tight text-slate-950">Payment transactions</h1><p className="mt-1 text-sm text-muted-foreground">Provider references, confirmation states, and associated accounts.</p></div>
    <div className="grid gap-3 sm:grid-cols-2"><Card><CardContent className="p-4"><p className="text-xs text-muted-foreground">Transactions shown</p><p className="mt-1 text-2xl font-semibold">{filtered.length}</p></CardContent></Card><Card><CardContent className="p-4"><p className="text-xs text-muted-foreground">Confirmed amount shown</p><p className="mt-1 text-2xl font-semibold">₦{totalConfirmed.toLocaleString("en-NG")}</p></CardContent></Card></div>
    <Card className="border-slate-200 shadow-sm"><CardHeader><CardTitle className="text-lg">Rent Score payments</CardTitle></CardHeader><CardContent className="space-y-4">
      <div className="grid gap-3 md:grid-cols-[1fr_240px]"><Input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search reference, account, renter, or property" className="bg-white" /><Select value={status} onValueChange={setStatus}><SelectTrigger className="bg-white"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="ALL">All states</SelectItem>{statuses.map((value) => <SelectItem key={value} value={value}>{value.replaceAll("_", " ")}</SelectItem>)}</SelectContent></Select></div>
      {loading ? <p className="text-sm text-muted-foreground">Loading transactions…</p> : !filtered.length ? <p className="text-sm text-muted-foreground">No payment transactions found.</p> : <div className="overflow-x-auto"><Table><TableHeader><TableRow><TableHead>Date</TableHead><TableHead>Reference</TableHead><TableHead>Account</TableHead><TableHead>Renter / property</TableHead><TableHead>Provider</TableHead><TableHead>Amount</TableHead><TableHead>State</TableHead><TableHead>Verified</TableHead></TableRow></TableHeader><TableBody>{filtered.map((item) => <TableRow key={item.id}><TableCell className="whitespace-nowrap">{dateLabel(item.createdAt)}</TableCell><TableCell className="font-mono text-xs">{item.reference}<div className="text-muted-foreground">{item.gatewayReference || "—"}</div></TableCell><TableCell>{item.account.name}<div className="text-xs text-muted-foreground">{item.account.email} · {item.account.type}</div></TableCell><TableCell>{item.renter?.name || "Personal report"}<div className="text-xs text-muted-foreground">{item.property?.name || item.renter?.email || "—"}</div></TableCell><TableCell>{item.provider.replaceAll("_", " ")}</TableCell><TableCell>₦{item.amountNgn.toLocaleString("en-NG")}</TableCell><TableCell><Badge variant={item.status === "SUCCEEDED" ? "default" : "outline"}>{item.status.replaceAll("_", " ")}</Badge></TableCell><TableCell className="whitespace-nowrap">{dateLabel(item.verifiedAt || item.confirmedAt || item.paidAt || "")}</TableCell></TableRow>)}</TableBody></Table></div>}
    </CardContent></Card>
    <Card className="border-slate-200 shadow-sm"><CardHeader><CardTitle className="text-lg">Refund requests</CardTitle><p className="text-sm text-muted-foreground">Record refunds handled with the provider. RentSure does not transfer funds from this screen; mark refunded only after the provider confirms completion.</p></CardHeader><CardContent className="space-y-3">
      {loading ? <p className="text-sm text-muted-foreground">Loading refund requests…</p> : refunds.length ? refunds.map((item) => <RefundReviewRow key={item.id} item={item} onUpdated={() => void load()} />) : <p className="text-sm text-muted-foreground">No refund requests.</p>}
    </CardContent></Card>
  </div>;
}
