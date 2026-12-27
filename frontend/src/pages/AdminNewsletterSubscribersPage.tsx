import { useEffect, useState } from "react";
import { Search } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { getErrorMessage } from "@/lib/errors";
import { listNewsletterSubscribers, type NewsletterSubscriber } from "@/lib/newsletter-api";

function dateLabel(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "-" : date.toLocaleString();
}

export default function AdminNewsletterSubscribersPage() {
  const [items, setItems] = useState<NewsletterSubscriber[]>([]);
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    setLoading(true);
    void listNewsletterSubscribers({ q: query, page, pageSize: 25 }).then((result) => {
      if (!active) return;
      setItems(result.items);
      setTotal(result.total);
      setTotalPages(result.totalPages);
    }).catch((error: unknown) => {
      if (active) toast.error(getErrorMessage(error, "Unable to load newsletter signups."));
    }).finally(() => {
      if (active) setLoading(false);
    });
    return () => { active = false; };
  }, [query, page]);

  return <div className="space-y-6">
    <div><p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[var(--rentsure-blue)]">Admin</p><h1 className="mt-2 text-2xl font-bold tracking-tight text-slate-950">Newsletter signups</h1><p className="mt-1 text-sm text-muted-foreground">Email addresses submitted through the landing page footer.</p></div>
    <Card><CardContent className="p-5"><p className="text-xs uppercase tracking-wider text-muted-foreground">Total signups</p><p className="mt-2 text-3xl font-semibold text-slate-950">{total}</p></CardContent></Card>
    <Card><CardHeader><CardTitle className="text-lg">Subscriber list</CardTitle></CardHeader><CardContent className="space-y-4">
      <div className="relative max-w-md"><Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" /><Input className="pl-9" type="search" aria-label="Search newsletter emails" placeholder="Search email address" value={query} onChange={(event) => { setPage(1); setQuery(event.target.value); }} /></div>
      {loading ? <p className="text-sm text-muted-foreground">Loading newsletter signups…</p> : null}
      {!loading && !items.length ? <p className="rounded-xl border border-dashed p-8 text-center text-sm text-muted-foreground">No newsletter signups found.</p> : null}
      {!loading && items.length > 0 ? <Table><TableHeader><TableRow><TableHead>Email address</TableHead><TableHead>Date submitted</TableHead></TableRow></TableHeader><TableBody>{items.map((item) => <TableRow key={item.id}><TableCell>{item.email}</TableCell><TableCell>{dateLabel(item.createdAt)}</TableCell></TableRow>)}</TableBody></Table> : null}
      <div className="flex items-center justify-between border-t pt-4 text-sm"><span className="text-muted-foreground">Page {page} of {totalPages}</span><div className="flex gap-2"><Button variant="outline" disabled={page <= 1 || loading} onClick={() => setPage((value) => value - 1)}>Previous</Button><Button variant="outline" disabled={page >= totalPages || loading} onClick={() => setPage((value) => value + 1)}>Next</Button></div></div>
    </CardContent></Card>
  </div>;
}
