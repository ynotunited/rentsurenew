import { useCallback, useEffect, useState } from "react";
import { Download, ReceiptText } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { getErrorMessage } from "@/lib/errors";
import { getPaymentReceipt, listPaymentTransactions, type PaymentTransaction } from "@/lib/payment-transactions";

function dateLabel(value?: string | null) {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : date.toLocaleString();
}

function money(amount: number, currency: string) {
  return new Intl.NumberFormat("en-NG", { style: "currency", currency: currency || "NGN", maximumFractionDigits: 0 }).format(amount);
}

function saveReceipt(payment: PaymentTransaction) {
  const content = [
    "RentSure payment receipt",
    `Reference: ${payment.reference}`,
    `Payment date: ${dateLabel(payment.paidAt || payment.confirmedAt || payment.verifiedAt)}`,
    `Account: ${payment.account.name} (${payment.account.email})`,
    `Purpose: ${payment.purpose === "PROFILE_ACTIVATION" ? "RentSure profile activation" : payment.renter ? `Rent Score report for ${payment.renter.name}` : "Renter Rent Score report"}`,
    `Provider: ${payment.provider.replaceAll("_", " ")}`,
    `Amount: ${money(payment.amountNgn, payment.currency)}`,
    "Status: Confirmed",
    "This receipt records a payment confirmed by RentSure."
  ].join("\n");
  const url = URL.createObjectURL(new Blob([content], { type: "text/plain;charset=utf-8" }));
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = `rentsure-receipt-${payment.reference}.txt`;
  anchor.click();
  URL.revokeObjectURL(url);
}

export function PaymentTransactionHistory({ scope }: { scope: "renter" | "workspace" }) {
  const [items, setItems] = useState<PaymentTransaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [receiptId, setReceiptId] = useState<string | null>(null);
  const load = useCallback(async () => {
    try { setItems((await listPaymentTransactions(scope)).items); }
    catch (error) { toast.error(getErrorMessage(error, "Could not load payment history")); }
    finally { setLoading(false); }
  }, [scope]);
  useEffect(() => { void load(); }, [load]);

  async function downloadReceipt(id: string) {
    setReceiptId(id);
    try { saveReceipt(await getPaymentReceipt(scope, id)); }
    catch (error) { toast.error(getErrorMessage(error, "Could not load receipt")); }
    finally { setReceiptId(null); }
  }

  return <Card className="border-slate-200 shadow-sm">
    <CardHeader><CardTitle className="flex items-center gap-2 text-lg"><ReceiptText className="h-5 w-5 text-[var(--rentsure-blue)]" />Rent Score transactions</CardTitle></CardHeader>
    <CardContent>
      {loading ? <p className="text-sm text-muted-foreground">Loading transaction history…</p> : !items.length ? <p className="text-sm text-muted-foreground">No Rent Score payments recorded yet.</p> :
        <div className="overflow-x-auto"><Table><TableHeader><TableRow><TableHead>Date</TableHead><TableHead>Reference</TableHead><TableHead>Purpose</TableHead><TableHead>Amount</TableHead><TableHead>Status</TableHead><TableHead className="text-right">Receipt</TableHead></TableRow></TableHeader>
          <TableBody>{items.map((item) => <TableRow key={item.id}>
            <TableCell className="whitespace-nowrap">{dateLabel(item.createdAt)}</TableCell><TableCell className="font-mono text-xs">{item.reference}</TableCell>
            <TableCell>{item.purpose === "PROFILE_ACTIVATION" ? "Profile activation" : item.renter ? `Report · ${item.renter.name}` : "Personal report"}</TableCell><TableCell>{money(item.amountNgn, item.currency)}</TableCell>
            <TableCell><Badge variant={item.status === "SUCCEEDED" ? "default" : "outline"}>{item.status.replaceAll("_", " ")}</Badge></TableCell>
            <TableCell className="text-right">{item.receiptAvailable ? <Button variant="outline" size="sm" disabled={receiptId === item.id} onClick={() => void downloadReceipt(item.id)}><Download className="mr-1.5 h-4 w-4" />{receiptId === item.id ? "Preparing…" : "Download"}</Button> : "—"}</TableCell>
          </TableRow>)}</TableBody></Table></div>}
    </CardContent>
  </Card>;
}
