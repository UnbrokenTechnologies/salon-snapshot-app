import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { z } from "zod";
import { toast } from "sonner";
import {
  BarChart3, CalendarDays, Receipt, Scissors, Users, Wallet, Package, UserCog, Banknote,
} from "lucide-react";
import {
  getAccess, claimOwner, getDashboard, getCalendar, setAppointmentStatus, listCustomers,
  listInvoices, listExpenses, saveExpense, transitionExpense, getInventory, getTeam,
  getCashRegister, cashAction, clockStaff,
} from "@/lib/salon.functions";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { dayAt, friendlyError, inr, statusLabel, timeAt, todayISO } from "@/lib/format";

const TABS = [
  { id: "dashboard", label: "Dashboard", icon: BarChart3 },
  { id: "calendar", label: "Calendar", icon: CalendarDays },
  { id: "customers", label: "Customers", icon: Users },
  { id: "billing", label: "Billing", icon: Receipt },
  { id: "expenses", label: "Expenses", icon: Wallet },
  { id: "cash", label: "Cash register", icon: Banknote },
  { id: "inventory", label: "Inventory", icon: Package },
  { id: "team", label: "Team", icon: UserCog },
] as const;
type Tab = (typeof TABS)[number]["id"];

export const Route = createFileRoute("/_authenticated/manage")({
  validateSearch: z.object({ tab: z.enum(TABS.map((t) => t.id) as [Tab, ...Tab[]]).optional() }),
  head: () => ({ meta: [{ title: "Management — Aurelia Unisex Salon" }, { name: "description", content: "Salon operations: appointments, billing, expenses, inventory and team." }, { property: "og:title", content: "Aurelia management" }, { property: "og:description", content: "Salon operations panel." }] }),
  component: Manage,
});

function Manage() {
  const { tab = "dashboard" } = Route.useSearch();
  const fetchAccess = useServerFn(getAccess);
  const claim = useServerFn(claimOwner);
  const qc = useQueryClient();
  const access = useQuery({ queryKey: ["access"], queryFn: () => fetchAccess() });
  const [branchId, setBranchId] = useState<string | null>(null);
  const claimM = useMutation({
    mutationFn: (fullName: string) => claim({ data: { fullName } }),
    onSuccess: () => { toast.success("Owner access granted"); qc.invalidateQueries({ queryKey: ["access"] }); },
    onError: (e) => toast.error(friendlyError(e)),
  });

  if (access.isPending) return <div className="p-10"><Skeleton className="h-96" /></div>;
  const a = access.data;
  if (!a || a.roles.length === 0) {
    return (
      <div className="flex min-h-screen items-center justify-center px-5">
        <div className="surface max-w-md p-8 text-center">
          <h1 className="font-display text-3xl">Team access required</h1>
          <p className="mt-2 text-sm text-muted-foreground">This area is for salon staff. Ask an owner to assign you a role.</p>
          {!a?.owner_exists && (
            <form className="mt-6 space-y-3 text-left" onSubmit={(e) => { e.preventDefault(); claimM.mutate(String(new FormData(e.currentTarget).get("name"))); }}>
              <p className="text-xs text-muted-foreground">No owner has been set up yet. You can become the first owner.</p>
              <Input name="name" placeholder="Your full name" required minLength={2} />
              <Button type="submit" className="w-full" disabled={claimM.isPending}>Become owner</Button>
            </form>
          )}
          <Button asChild variant="ghost" className="mt-4"><Link to="/">Back to site</Link></Button>
        </div>
      </div>
    );
  }
  const branch = branchId ?? a.branches[0]?.id;

  return (
    <div className="flex min-h-screen">
      <aside className="hidden w-60 shrink-0 flex-col bg-sidebar p-4 text-sidebar-foreground md:flex">
        <Link to="/" className="flex items-center gap-2 px-2 py-3"><Scissors className="h-5 w-5 text-sidebar-primary" /><span className="font-display text-xl">Aurelia</span></Link>
        <nav className="mt-6 flex flex-col gap-1">
          {TABS.map((t) => (
            <Link key={t.id} to="/manage" search={{ tab: t.id }} className={`flex items-center gap-3 rounded-md px-3 py-2 text-sm ${tab === t.id ? "bg-sidebar-accent text-sidebar-accent-foreground" : "text-sidebar-foreground/70 hover:bg-sidebar-accent/60"}`}>
              <t.icon className="h-4 w-4" />{t.label}
            </Link>
          ))}
        </nav>
        <p className="mt-auto px-3 text-xs text-sidebar-foreground/50">Role: {a.roles.join(", ")}</p>
      </aside>
      <main className="flex-1 overflow-x-hidden">
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-card px-6 py-4">
          <h1 className="font-display text-2xl">{TABS.find((t) => t.id === tab)?.label}</h1>
          <div className="flex items-center gap-2">
            <select value={branch} onChange={(e) => setBranchId(e.target.value)} className="rounded-md border bg-background px-3 py-1.5 text-sm">
              {a.branches.map((b: any) => <option key={b.id} value={b.id}>{b.name}</option>)}
            </select>
          </div>
        </header>
        <div className="flex gap-1 overflow-x-auto border-b border-border bg-card px-4 py-2 md:hidden">
          {TABS.map((t) => <Link key={t.id} to="/manage" search={{ tab: t.id }} className={`whitespace-nowrap rounded px-3 py-1 text-xs ${tab === t.id ? "bg-primary text-primary-foreground" : "text-muted-foreground"}`}>{t.label}</Link>)}
        </div>
        <div className="p-6">
          {tab === "dashboard" && <Dashboard branchId={branch} />}
          {tab === "calendar" && <CalendarView branchId={branch} />}
          {tab === "customers" && <Customers branchId={branch} />}
          {tab === "billing" && <Billing branchId={branch} />}
          {tab === "expenses" && <Expenses branchId={branch} />}
          {tab === "cash" && <Cash branchId={branch} />}
          {tab === "inventory" && <Inventory branchId={branch} />}
          {tab === "team" && <Team branchId={branch} />}
        </div>
      </main>
    </div>
  );
}

function Metric({ label, value }: { label: string; value: React.ReactNode }) {
  return <div className="surface p-4"><p className="text-xs text-muted-foreground">{label}</p><p className="mt-1 font-display text-2xl">{value}</p></div>;
}
function Loading() { return <Skeleton className="h-64" />; }
function Err() { return <p className="text-sm text-destructive">Couldn't load this section. Please retry.</p>; }

function StatusActions({ branchId, appt }: { branchId: string; appt: any }) {
  const fn = useServerFn(setAppointmentStatus);
  const qc = useQueryClient();
  const m = useMutation({
    mutationFn: (status: any) => fn({ data: { branchId, appointmentId: appt.id, status } }),
    onSuccess: () => { qc.invalidateQueries(); toast.success("Status updated"); },
    onError: (e) => toast.error(friendlyError(e)),
  });
  const next: Record<string, string[]> = { held: ["confirmed", "cancelled"], confirmed: ["checked_in", "no_show", "cancelled"], checked_in: ["in_progress"], in_progress: ["completed"] };
  return <div className="flex flex-wrap gap-1">{(next[appt.status] ?? []).map((s) => <Button key={s} size="sm" variant={s === "cancelled" || s === "no_show" ? "ghost" : "outline"} disabled={m.isPending} onClick={() => m.mutate(s)}>{statusLabel(s)}</Button>)}</div>;
}

function Dashboard({ branchId }: { branchId: string }) {
  const fn = useServerFn(getDashboard);
  const [date, setDate] = useState(todayISO());
  const q = useQuery({ queryKey: ["dash", branchId, date], queryFn: () => fn({ data: { branchId, date } }) });
  if (q.isPending) return <Loading />; if (q.isError) return <Err />;
  const d = q.data!; const m = d.metrics;
  const maxSale = Math.max(1, ...d.sales_trend.map((x: any) => Number(x.sales) + Number(x.collections)));
  return (
    <div className="space-y-6">
      <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="w-44 bg-card" />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Metric label="Appointments" value={m.appointments_today} />
        <Metric label="Sales (issued)" value={inr(m.sales)} />
        <Metric label="Collections" value={inr(m.collections)} />
        <Metric label="Outstanding" value={inr(m.outstanding)} />
        <Metric label="Checked in / in progress" value={`${m.checked_in} / ${m.in_progress}`} />
        <Metric label="Completed" value={m.completed} />
        <Metric label="Approved expenses" value={inr(m.approved_expenses)} />
        <Metric label="Low-stock products" value={m.low_stock} />
      </div>
      <div className="grid gap-6 lg:grid-cols-[2fr_1fr]">
        <div className="surface p-5">
          <p className="eyebrow">Last 14 days</p>
          <div className="mt-4 flex h-40 items-end gap-1.5">
            {d.sales_trend.map((x: any) => (
              <div key={x.day} className="flex flex-1 flex-col justify-end gap-0.5" title={`${x.day}: ${inr(x.sales)}`}>
                <div className="rounded-t bg-gold" style={{ height: `${(Number(x.collections) / maxSale) * 100}%` }} />
                <div className="bg-primary" style={{ height: `${(Number(x.sales) / maxSale) * 100}%` }} />
              </div>
            ))}
          </div>
          <p className="mt-2 text-xs text-muted-foreground">Green: sales · Gold: collections</p>
        </div>
        <div className="surface p-5">
          <p className="eyebrow">Popular (30 days)</p>
          <ul className="mt-3 space-y-2 text-sm">{d.popular_services.length === 0 ? <li className="text-muted-foreground">No data yet</li> : d.popular_services.map((p: any) => <li key={p.name} className="flex justify-between"><span className="truncate">{p.name}</span><span>{p.count}</span></li>)}</ul>
        </div>
      </div>
      <div className="surface overflow-x-auto">
        <Table><TableHeader><TableRow><TableHead>Time</TableHead><TableHead>Customer</TableHead><TableHead>Services</TableHead><TableHead>Staff</TableHead><TableHead>Status</TableHead><TableHead /></TableRow></TableHeader>
          <TableBody>
            {d.appointments.length === 0 && <TableRow><TableCell colSpan={6} className="py-8 text-center text-muted-foreground">No appointments on this day.</TableCell></TableRow>}
            {d.appointments.map((a: any) => (
              <TableRow key={a.id}><TableCell>{timeAt(a.starts_at)}</TableCell><TableCell>{a.customer}</TableCell><TableCell className="max-w-56 truncate">{a.services}</TableCell><TableCell>{a.staff}</TableCell><TableCell><Badge variant="secondary">{statusLabel(a.status)}</Badge></TableCell><TableCell><StatusActions branchId={branchId} appt={a} /></TableCell></TableRow>
            ))}
          </TableBody></Table>
      </div>
    </div>
  );
}

function CalendarView({ branchId }: { branchId: string }) {
  const fn = useServerFn(getCalendar);
  const [date, setDate] = useState(todayISO());
  const q = useQuery({ queryKey: ["cal", branchId, date], queryFn: () => fn({ data: { branchId, date } }) });
  if (q.isPending) return <Loading />; if (q.isError) return <Err />;
  const d = q.data!;
  const open = d.hours ? Number(d.hours.opens_at.slice(0, 2)) : 10;
  const close = d.hours ? Number(d.hours.closes_at.slice(0, 2)) : 20;
  const hours = Array.from({ length: Math.max(1, close - open) }, (_, i) => open + i);
  const hourOf = (iso: string) => { const t = new Date(iso).toLocaleTimeString("en-GB", { timeZone: d.timezone, hour12: false }); const [h, mi] = t.split(":").map(Number); return (h ?? 0) + (mi ?? 0) / 60; };
  return (
    <div className="space-y-4">
      <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="w-44 bg-card" />
      {!d.hours && <p className="text-sm text-muted-foreground">Salon closed on this day.</p>}
      <div className="surface overflow-x-auto">
        <div className="grid min-w-[700px]" style={{ gridTemplateColumns: `64px repeat(${d.staff.length}, minmax(140px,1fr))` }}>
          <div />
          {d.staff.map((s: any) => <div key={s.id} className="border-b border-l border-border p-2 text-sm font-medium">{s.name}<p className="text-xs font-normal text-muted-foreground">{s.designation}</p></div>)}
          <div className="relative" style={{ height: hours.length * 56 }}>{hours.map((h, i) => <span key={h} className="absolute right-2 text-xs text-muted-foreground" style={{ top: i * 56 }}>{h}:00</span>)}</div>
          {d.staff.map((s: any) => (
            <div key={s.id} className="relative border-l border-border" style={{ height: hours.length * 56, backgroundImage: "repeating-linear-gradient(to bottom, transparent 0 55px, var(--color-border) 55px 56px)" }}>
              {d.items.filter((i: any) => i.staff_id === s.id).map((i: any) => {
                const top = (hourOf(i.starts_at) - open) * 56; const h = (hourOf(i.ends_at) - hourOf(i.starts_at)) * 56;
                return <div key={i.id} className="absolute inset-x-1 overflow-hidden rounded-md border-l-2 border-gold bg-gold-soft p-1.5 text-xs" style={{ top, height: Math.max(h, 24) }}><p className="font-medium">{i.customer}</p><p className="truncate text-muted-foreground">{i.service_name}</p></div>;
              })}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function Customers({ branchId }: { branchId: string }) {
  const fn = useServerFn(listCustomers);
  const [search, setSearch] = useState(""); const [page, setPage] = useState(0);
  const q = useQuery({ queryKey: ["customers", branchId, search, page], queryFn: () => fn({ data: { branchId, search, limit: 25, offset: page * 25 } }) });
  return (
    <div className="space-y-4">
      <Input placeholder="Search name, phone, code, email" value={search} onChange={(e) => { setSearch(e.target.value); setPage(0); }} className="max-w-sm bg-card" />
      {q.isPending ? <Loading /> : q.isError ? <Err /> : (
        <div className="surface overflow-x-auto">
          <Table><TableHeader><TableRow><TableHead>Code</TableHead><TableHead>Name</TableHead><TableHead>Phone</TableHead><TableHead>Email</TableHead><TableHead>Visits</TableHead><TableHead>Last visit</TableHead></TableRow></TableHeader>
            <TableBody>{q.data!.rows.map((c: any) => <TableRow key={c.id}><TableCell>{c.customer_code}</TableCell><TableCell>{c.full_name}</TableCell><TableCell>{c.phone}</TableCell><TableCell>{c.email ?? "—"}</TableCell><TableCell>{c.visit_count}</TableCell><TableCell>{dayAt(c.last_visit)}</TableCell></TableRow>)}</TableBody></Table>
          <Pager total={q.data!.total} page={page} setPage={setPage} />
        </div>
      )}
    </div>
  );
}

function Pager({ total, page, setPage }: { total: number; page: number; setPage: (n: number) => void }) {
  const pages = Math.max(1, Math.ceil(total / 25));
  return <div className="flex items-center justify-between border-t border-border p-3 text-xs text-muted-foreground"><span>{total} records</span><div className="flex gap-1"><Button size="sm" variant="ghost" disabled={page === 0} onClick={() => setPage(page - 1)}>Prev</Button><span className="px-2 py-1.5">{page + 1}/{pages}</span><Button size="sm" variant="ghost" disabled={page + 1 >= pages} onClick={() => setPage(page + 1)}>Next</Button></div></div>;
}

function Billing({ branchId }: { branchId: string }) {
  const fn = useServerFn(listInvoices);
  const [status, setStatus] = useState(""); const [page, setPage] = useState(0);
  const q = useQuery({ queryKey: ["invoices", branchId, status, page], queryFn: () => fn({ data: { branchId, status, limit: 25, offset: page * 25 } }) });
  return (
    <div className="space-y-4">
      <div className="flex gap-2">{["", "draft", "issued", "void"].map((s) => <Button key={s} size="sm" variant={status === s ? "default" : "outline"} onClick={() => { setStatus(s); setPage(0); }}>{s ? statusLabel(s) : "All"}</Button>)}</div>
      {q.isPending ? <Loading /> : q.isError ? <Err /> : (
        <div className="surface overflow-x-auto">
          <Table><TableHeader><TableRow><TableHead>Number</TableHead><TableHead>Customer</TableHead><TableHead>Issued</TableHead><TableHead>Total</TableHead><TableHead>Paid</TableHead><TableHead>Status</TableHead></TableRow></TableHeader>
            <TableBody>
              {q.data!.rows.length === 0 && <TableRow><TableCell colSpan={6} className="py-8 text-center text-muted-foreground">No invoices yet. Invoices are created at checkout after a service.</TableCell></TableRow>}
              {q.data!.rows.map((i: any) => <TableRow key={i.id}><TableCell>{i.number ?? "Draft"}</TableCell><TableCell>{i.customer}</TableCell><TableCell>{dayAt(i.issued_at)}</TableCell><TableCell>{inr(i.total)}</TableCell><TableCell>{inr(i.paid)}</TableCell><TableCell><Badge variant="secondary">{statusLabel(i.payment_state)}</Badge></TableCell></TableRow>)}
            </TableBody></Table>
          <Pager total={q.data!.total} page={page} setPage={setPage} />
        </div>
      )}
    </div>
  );
}

function Expenses({ branchId }: { branchId: string }) {
  const list = useServerFn(listExpenses); const save = useServerFn(saveExpense); const trans = useServerFn(transitionExpense);
  const qc = useQueryClient();
  const [status, setStatus] = useState(""); const [page, setPage] = useState(0); const [open, setOpen] = useState(false);
  const q = useQuery({ queryKey: ["expenses", branchId, status, page], queryFn: () => list({ data: { branchId, status, limit: 25, offset: page * 25 } }) });
  const saveM = useMutation({ mutationFn: (v: any) => save({ data: v }), onSuccess: () => { toast.success("Expense saved as draft"); setOpen(false); qc.invalidateQueries({ queryKey: ["expenses"] }); }, onError: (e) => toast.error(friendlyError(e)) });
  const tM = useMutation({ mutationFn: (v: any) => trans({ data: v }), onSuccess: () => { toast.success("Expense updated"); qc.invalidateQueries({ queryKey: ["expenses"] }); }, onError: (e) => toast.error(friendlyError(e)) });
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        {["", "draft", "submitted", "approved", "rejected", "void"].map((s) => <Button key={s} size="sm" variant={status === s ? "default" : "outline"} onClick={() => { setStatus(s); setPage(0); }}>{s ? statusLabel(s) : "All"}</Button>)}
        <Button size="sm" className="ml-auto" onClick={() => setOpen(!open)}>{open ? "Close" : "New expense"}</Button>
      </div>
      {open && q.data && (
        <form className="surface grid gap-3 p-5 sm:grid-cols-3" onSubmit={(e) => { e.preventDefault(); const f = new FormData(e.currentTarget); saveM.mutate({ branchId, categoryId: f.get("cat"), supplierId: f.get("sup") || null, expenseDate: f.get("date"), description: f.get("desc"), amount: Number(f.get("amt")), taxAmount: Number(f.get("tax") || 0) }); }}>
          <div><Label>Category</Label><select name="cat" required className="mt-1.5 w-full rounded-md border bg-background px-3 py-2 text-sm">{q.data.categories.map((c: any) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></div>
          <div><Label>Supplier</Label><select name="sup" className="mt-1.5 w-full rounded-md border bg-background px-3 py-2 text-sm"><option value="">—</option>{q.data.suppliers.map((c: any) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></div>
          <div><Label>Date</Label><Input name="date" type="date" defaultValue={todayISO()} required className="mt-1.5" /></div>
          <div className="sm:col-span-3"><Label>Description</Label><Input name="desc" required minLength={2} className="mt-1.5" /></div>
          <div><Label>Amount (₹)</Label><Input name="amt" type="number" step="0.01" min="0.01" required className="mt-1.5" /></div>
          <div><Label>Tax (₹)</Label><Input name="tax" type="number" step="0.01" min="0" className="mt-1.5" /></div>
          <Button type="submit" disabled={saveM.isPending} className="self-end">Save draft</Button>
        </form>
      )}
      {q.isPending ? <Loading /> : q.isError ? <Err /> : (
        <div className="surface overflow-x-auto">
          <Table><TableHeader><TableRow><TableHead>Date</TableHead><TableHead>Category</TableHead><TableHead>Description</TableHead><TableHead>Amount</TableHead><TableHead>Status</TableHead><TableHead /></TableRow></TableHeader>
            <TableBody>
              {q.data!.rows.length === 0 && <TableRow><TableCell colSpan={6} className="py-8 text-center text-muted-foreground">No expenses recorded.</TableCell></TableRow>}
              {q.data!.rows.map((x: any) => (
                <TableRow key={x.id}><TableCell>{dayAt(x.expense_date)}</TableCell><TableCell>{x.category}</TableCell><TableCell className="max-w-64 truncate">{x.description}</TableCell><TableCell>{inr(x.amount)}</TableCell><TableCell><Badge variant="secondary">{statusLabel(x.status)}</Badge></TableCell>
                  <TableCell className="space-x-1">
                    {x.status === "draft" && <Button size="sm" variant="outline" onClick={() => tM.mutate({ branchId, expenseId: x.id, action: "submit" })}>Submit</Button>}
                    {x.status === "submitted" && <><Button size="sm" variant="outline" onClick={() => tM.mutate({ branchId, expenseId: x.id, action: "approve" })}>Approve</Button><Button size="sm" variant="ghost" onClick={() => tM.mutate({ branchId, expenseId: x.id, action: "reject" })}>Reject</Button></>}
                  </TableCell></TableRow>
              ))}
            </TableBody></Table>
          <Pager total={q.data!.total} page={page} setPage={setPage} />
        </div>
      )}
    </div>
  );
}

function Cash({ branchId }: { branchId: string }) {
  const fn = useServerFn(getCashRegister); const act = useServerFn(cashAction); const qc = useQueryClient();
  const q = useQuery({ queryKey: ["cash", branchId], queryFn: () => fn({ data: { branchId } }) });
  const [amt, setAmt] = useState("");
  const m = useMutation({ mutationFn: (action: any) => act({ data: { branchId, action, amount: Number(amt || 0) } }), onSuccess: () => { setAmt(""); toast.success("Cash register updated"); qc.invalidateQueries({ queryKey: ["cash"] }); }, onError: (e) => toast.error(friendlyError(e)) });
  if (q.isPending) return <Loading />; if (q.isError) return <Err />;
  const d = q.data!;
  return (
    <div className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-3"><Metric label="Session" value={d.session ? "Open" : "Closed"} /><Metric label="Opening float" value={inr(d.session?.opening_amount)} /><Metric label="Expected in drawer" value={inr(d.expected)} /></div>
      <div className="surface flex flex-wrap items-end gap-2 p-5">
        <div><Label>Amount (₹)</Label><Input type="number" min="0" step="0.01" value={amt} onChange={(e) => setAmt(e.target.value)} className="mt-1.5 w-40" /></div>
        {d.session ? <><Button variant="outline" disabled={m.isPending} onClick={() => m.mutate("deposit")}>Cash in</Button><Button variant="outline" disabled={m.isPending} onClick={() => m.mutate("withdrawal")}>Cash out</Button><Button disabled={m.isPending} onClick={() => m.mutate("close")}>Close with counted amount</Button></> : <Button disabled={m.isPending} onClick={() => m.mutate("open")}>Open session</Button>}
      </div>
      <div className="surface"><Table><TableHeader><TableRow><TableHead>Time</TableHead><TableHead>Type</TableHead><TableHead>Amount</TableHead></TableRow></TableHeader><TableBody>{d.entries.map((e: any) => <TableRow key={e.id}><TableCell>{timeAt(e.at)}</TableCell><TableCell>{statusLabel(e.kind)}</TableCell><TableCell>{inr(e.amount)}</TableCell></TableRow>)}</TableBody></Table></div>
    </div>
  );
}

function Inventory({ branchId }: { branchId: string }) {
  const fn = useServerFn(getInventory);
  const q = useQuery({ queryKey: ["inv", branchId], queryFn: () => fn({ data: { branchId } }) });
  if (q.isPending) return <Loading />; if (q.isError) return <Err />;
  return (
    <div className="surface overflow-x-auto">
      <Table><TableHeader><TableRow><TableHead>SKU</TableHead><TableHead>Product</TableHead><TableHead>Use</TableHead><TableHead>Price</TableHead><TableHead>Stock</TableHead><TableHead>Reorder at</TableHead></TableRow></TableHeader>
        <TableBody>{q.data!.products.map((p: any) => { const low = Number(p.stock) <= Number(p.reorder_level ?? 0); return <TableRow key={p.id}><TableCell>{p.sku}</TableCell><TableCell>{p.name}</TableCell><TableCell className="capitalize">{p.usage_type}</TableCell><TableCell>{p.sale_price != null ? inr(p.sale_price) : "—"}</TableCell><TableCell className={low ? "font-medium text-destructive" : ""}>{p.stock} {p.unit}</TableCell><TableCell>{p.reorder_level ?? "—"}</TableCell></TableRow>; })}</TableBody></Table>
      <p className="border-t border-border p-3 text-xs text-muted-foreground">Stock is calculated from recorded stock movements.</p>
    </div>
  );
}

function Team({ branchId }: { branchId: string }) {
  const fn = useServerFn(getTeam); const clock = useServerFn(clockStaff); const qc = useQueryClient();
  const q = useQuery({ queryKey: ["team", branchId], queryFn: () => fn({ data: { branchId } }) });
  const m = useMutation({ mutationFn: (staffId: string) => clock({ data: { branchId, staffId } }), onSuccess: (r: any) => { toast.success(r.action === "clock_in" ? "Clocked in" : "Clocked out"); qc.invalidateQueries({ queryKey: ["team"] }); }, onError: (e) => toast.error(friendlyError(e)) });
  if (q.isPending) return <Loading />; if (q.isError) return <Err />;
  return (
    <div className="surface overflow-x-auto">
      <Table><TableHeader><TableRow><TableHead>Code</TableHead><TableHead>Name</TableHead><TableHead>Role</TableHead><TableHead>Services</TableHead><TableHead>Commission</TableHead><TableHead>Attendance</TableHead></TableRow></TableHeader>
        <TableBody>{q.data!.staff.map((s: any) => <TableRow key={s.id}><TableCell>{s.employee_code}</TableCell><TableCell>{s.full_name}</TableCell><TableCell>{s.designation}</TableCell><TableCell>{s.services}</TableCell><TableCell>{inr(s.commission_total)}</TableCell><TableCell><Button size="sm" variant={s.attendance_open ? "default" : "outline"} disabled={m.isPending || !s.active} onClick={() => m.mutate(s.id)}>{s.attendance_open ? "Clock out" : "Clock in"}</Button></TableCell></TableRow>)}</TableBody></Table>
    </div>
  );
}
