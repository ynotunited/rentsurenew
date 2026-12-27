import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { getErrorMessage } from "@/lib/errors";
import { listAdminPaymentTransactions, type PaymentTransaction } from "@/lib/payment-transactions";

function dateLabel(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : date.toLocaleString();
}

export default function AdminPaymentTransactionsPage() {
  const [items, setItems] = useState<PaymentTransaction[]>([]);
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("ALL");
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    void listAdminPaymentTransactions().then((response) => setItems(response.items)).catch((error: unknown) => toast.error(getErrorMessage(error, "Could not load payment transactions"))).finally(() => setLoading(false));
  }, []);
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
  </div>;
}
