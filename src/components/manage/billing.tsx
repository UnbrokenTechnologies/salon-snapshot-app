import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { Ban, Download, Plus, Printer, Trash2 } from "lucide-react";
import { Textarea } from "@/components/ui/textarea";
import {
  createInvoice, getAppointmentForCheckout, getInventory, getInvoice, issueInvoice,
  listCustomers, listInvoices, recordPayment, voidInvoice,
} from "@/lib/salon.functions";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { dateTimeAt, dayAt, friendlyError, inr, statusLabel } from "@/lib/format";

type LineType = "service" | "product" | "package" | "membership" | "fee";
type Line = {
  key: string; line_type: LineType; description: string; quantity: number; unit_price: number;
  discount_amount: number; tax_rate: number; appointment_item_id?: string | null; product_id?: string | null;
};

const round2 = (n: number) => Math.round(n * 100) / 100;
function lineMath(l: Line) {
  const gross = round2(l.quantity * l.unit_price);
  const taxable = Math.max(0, gross - l.discount_amount);
  const tax = round2((taxable * l.tax_rate) / 100);
  return { gross, taxable, tax, total: taxable + tax };
}
const newKey = () => Math.random().toString(36).slice(2);
const select = "w-full rounded-md border bg-background px-2 py-1.5 text-sm";

export function Billing({ branchId, checkoutId, onCheckoutDone, canVoid }: { branchId: string; checkoutId?: string | undefined; onCheckoutDone: () => void; canVoid: boolean }) {
  const fn = useServerFn(listInvoices);
  const [status, setStatus] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(0);
  const [creating, setCreating] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);
  const q = useQuery({
    queryKey: ["invoices", branchId, status, search, page],
    queryFn: () => fn({ data: { branchId, status, search, limit: 25, offset: page * 25 } }),
  });

  useEffect(() => { if (checkoutId) setCreating(true); }, [checkoutId]);

  const pages = Math.max(1, Math.ceil((q.data?.total ?? 0) / 25));
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        {["", "draft", "issued", "void"].map((s) => (
          <Button key={s} size="sm" variant={status === s ? "default" : "outline"} onClick={() => { setStatus(s); setPage(0); }}>{s ? statusLabel(s) : "All"}</Button>
        ))}
        <Input placeholder="Invoice no. or customer" value={search} onChange={(e) => { setSearch(e.target.value); setPage(0); }} className="w-56 bg-card" />
        <Button size="sm" className="ml-auto" onClick={() => setCreating(true)}><Plus className="mr-1 h-4 w-4" />New invoice</Button>
      </div>

      {q.isPending ? <Skeleton className="h-64" /> : q.isError ? <p className="text-sm text-destructive">Couldn't load invoices.</p> : (
        <div className="surface overflow-x-auto">
          <Table>
            <TableHeader><TableRow><TableHead>Number</TableHead><TableHead>Customer</TableHead><TableHead>Issued</TableHead><TableHead>Total</TableHead><TableHead>Paid</TableHead><TableHead>Balance</TableHead><TableHead>Status</TableHead></TableRow></TableHeader>
            <TableBody>
              {q.data.rows.length === 0 && <TableRow><TableCell colSpan={7} className="py-8 text-center text-muted-foreground">No invoices yet. Use “Checkout” on a completed appointment or create one here.</TableCell></TableRow>}
              {q.data.rows.map((i: any) => (
                <TableRow key={i.id} className="cursor-pointer" onClick={() => setOpenId(i.id)}>
                  <TableCell className="font-medium">{i.number ?? "Draft"}</TableCell>
                  <TableCell>{i.customer}</TableCell>
                  <TableCell>{dayAt(i.issued_at)}</TableCell>
                  <TableCell>{inr(i.total)}</TableCell>
                  <TableCell>{inr(i.paid)}</TableCell>
                  <TableCell>{i.status === "issued" ? inr(i.balance) : "—"}</TableCell>
                  <TableCell><Badge variant={i.payment_state === "paid" ? "default" : i.status === "void" ? "destructive" : "secondary"}>{i.status === "draft" ? "Draft" : statusLabel(i.payment_state)}</Badge></TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          <div className="flex items-center justify-between border-t border-border p-3 text-xs text-muted-foreground">
            <span>{q.data.total} invoices</span>
            <div className="flex gap-1"><Button size="sm" variant="ghost" disabled={page === 0} onClick={() => setPage(page - 1)}>Prev</Button><span className="px-2 py-1.5">{page + 1}/{pages}</span><Button size="sm" variant="ghost" disabled={page + 1 >= pages} onClick={() => setPage(page + 1)}>Next</Button></div>
          </div>
        </div>
      )}

      {creating && (
        <NewInvoiceDialog
          branchId={branchId}
          appointmentId={checkoutId}
          onClose={() => { setCreating(false); onCheckoutDone(); }}
          onCreated={(id) => { setCreating(false); onCheckoutDone(); setOpenId(id); }}
        />
      )}
      {openId && <InvoiceDialog branchId={branchId} invoiceId={openId} canVoid={canVoid} onClose={() => setOpenId(null)} />}
    </div>
  );
}

function NewInvoiceDialog({ branchId, appointmentId, onClose, onCreated }: { branchId: string; appointmentId?: string | undefined; onClose: () => void; onCreated: (id: string) => void }) {
  const checkoutFn = useServerFn(getAppointmentForCheckout);
  const customersFn = useServerFn(listCustomers);
  const inventoryFn = useServerFn(getInventory);
  const createFn = useServerFn(createInvoice);
  const qc = useQueryClient();

  const [customer, setCustomer] = useState<{ id: string; full_name: string; phone?: string } | null>(null);
  const [search, setSearch] = useState("");
  const [lines, setLines] = useState<Line[]>([]);

  const appt = useQuery({
    queryKey: ["checkout", appointmentId],
    queryFn: () => checkoutFn({ data: { branchId, appointmentId: appointmentId! } }),
    enabled: !!appointmentId,
  });
  useEffect(() => {
    const a = appt.data;
    if (!a) return;
    setCustomer({ id: a.customer.id, full_name: a.customer.full_name, phone: a.customer.phone });
    setLines(a.items.map((i: any) => ({
      key: newKey(), line_type: "service", description: i.service_name, quantity: 1, unit_price: Number(i.unit_price),
      discount_amount: 0, tax_rate: Number(i.tax_rate ?? 0), appointment_item_id: i.id,
    })));
  }, [appt.data]);

  const customers = useQuery({
    queryKey: ["customers-pick", branchId, search],
    queryFn: () => customersFn({ data: { branchId, search, limit: 8, offset: 0 } }),
    enabled: !appointmentId && !customer && search.length >= 2,
  });
  const inventory = useQuery({ queryKey: ["inv", branchId], queryFn: () => inventoryFn({ data: { branchId } }) });
  const products = (inventory.data?.products ?? []).filter((p: any) => p.sale_price != null && p.usage_type !== "professional" && p.active);

  const totals = useMemo(() => lines.reduce((acc, l) => {
    const m = lineMath(l);
    return { sub: acc.sub + m.gross, disc: acc.disc + l.discount_amount, tax: acc.tax + m.tax };
  }, { sub: 0, disc: 0, tax: 0 }), [lines]);
  const invalid = !customer || lines.length === 0 || lines.some((l) => !l.description.trim() || l.quantity <= 0 || l.unit_price < 0 || l.discount_amount < 0 || l.discount_amount > round2(l.quantity * l.unit_price));

  const update = (key: string, patch: Partial<Line>) => setLines((ls) => ls.map((l) => (l.key === key ? { ...l, ...patch } : l)));

  const m = useMutation({
    mutationFn: () => createFn({ data: {
      branchId, customerId: customer!.id, appointmentId: appointmentId ?? null,
      lines: lines.map(({ key: _k, ...l }) => ({ ...l, appointment_item_id: l.appointment_item_id ?? null, product_id: l.product_id ?? null })),
    } }),
    onSuccess: (res: any) => { toast.success("Draft invoice created"); qc.invalidateQueries({ queryKey: ["invoices"] }); onCreated(res.invoice.id); },
    onError: (e) => toast.error(friendlyError(e)),
  });

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[90vh] max-w-4xl overflow-y-auto">
        <DialogHeader><DialogTitle className="font-display text-2xl">{appointmentId ? "Checkout" : "New invoice"}</DialogTitle></DialogHeader>
        {appointmentId && appt.isPending && <Skeleton className="h-40" />}
        {appointmentId && appt.isError && <p className="text-sm text-destructive">{friendlyError(appt.error)}</p>}
        {appt.data?.invoice && <p className="rounded-md bg-muted p-3 text-sm">This appointment already has invoice {appt.data.invoice.number ?? "(draft)"}.</p>}

        <div className="space-y-2">
          <Label>Customer</Label>
          {customer ? (
            <div className="flex items-center justify-between rounded-md border p-3 text-sm">
              <span><span className="font-medium">{customer.full_name}</span> {customer.phone && <span className="text-muted-foreground">· {customer.phone}</span>}</span>
              {!appointmentId && <Button size="sm" variant="ghost" onClick={() => setCustomer(null)}>Change</Button>}
            </div>
          ) : (
            <div>
              <Input placeholder="Search by name or phone (min 2 letters)" value={search} onChange={(e) => setSearch(e.target.value)} />
              <div className="mt-1 divide-y rounded-md border empty:hidden">
                {(customers.data?.rows ?? []).map((c: any) => (
                  <button key={c.id} type="button" className="block w-full px-3 py-2 text-left text-sm hover:bg-muted" onClick={() => setCustomer(c)}>{c.full_name} <span className="text-muted-foreground">· {c.phone}</span></button>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Label>Items</Label>
            <div className="flex flex-wrap gap-2">
              <select className={select + " w-56"} value="" onChange={(e) => {
                const p = products.find((x: any) => x.id === e.target.value); if (!p) return;
                setLines((ls) => [...ls, { key: newKey(), line_type: "product", description: p.name, quantity: 1, unit_price: Number(p.sale_price), discount_amount: 0, tax_rate: Number(p.tax_rate ?? 0), product_id: p.id }]);
              }}>
                <option value="">+ Add retail product…</option>
                {products.map((p: any) => <option key={p.id} value={p.id}>{p.name} · {inr(p.sale_price)} ({p.stock} in stock)</option>)}
              </select>
              <Button size="sm" variant="outline" type="button" onClick={() => setLines((ls) => [...ls, { key: newKey(), line_type: "service", description: "", quantity: 1, unit_price: 0, discount_amount: 0, tax_rate: 18 }])}>+ Custom line</Button>
            </div>
          </div>
          <div className="overflow-x-auto rounded-md border">
            <table className="w-full text-sm">
              <thead className="bg-muted text-xs text-muted-foreground"><tr><th className="p-2 text-left">Type</th><th className="p-2 text-left">Description</th><th className="p-2">Qty</th><th className="p-2">Price</th><th className="p-2">Discount</th><th className="p-2">Tax %</th><th className="p-2 text-right">Total</th><th /></tr></thead>
              <tbody>
                {lines.length === 0 && <tr><td colSpan={8} className="p-6 text-center text-muted-foreground">No items yet.</td></tr>}
                {lines.map((l) => (
                  <tr key={l.key} className="border-t">
                    <td className="p-1.5"><select className={select} value={l.line_type} disabled={!!l.appointment_item_id || !!l.product_id} onChange={(e) => update(l.key, { line_type: e.target.value as LineType })}>{["service", "product", "package", "membership", "fee"].map((t) => <option key={t} value={t}>{statusLabel(t)}</option>)}</select></td>
                    <td className="p-1.5"><Input value={l.description} onChange={(e) => update(l.key, { description: e.target.value })} className="min-w-44" /></td>
                    <td className="p-1.5"><Input type="number" min="1" step="1" value={l.quantity} disabled={!!l.appointment_item_id} onChange={(e) => update(l.key, { quantity: Number(e.target.value) })} className="w-16" /></td>
                    <td className="p-1.5"><Input type="number" min="0" step="0.01" value={l.unit_price} disabled={!!l.appointment_item_id} onChange={(e) => update(l.key, { unit_price: Number(e.target.value) })} className="w-24" /></td>
                    <td className="p-1.5"><Input type="number" min="0" step="0.01" value={l.discount_amount} onChange={(e) => update(l.key, { discount_amount: Number(e.target.value) })} className="w-24" /></td>
                    <td className="p-1.5"><Input type="number" min="0" max="100" step="0.01" value={l.tax_rate} onChange={(e) => update(l.key, { tax_rate: Number(e.target.value) })} className="w-20" /></td>
                    <td className="p-1.5 text-right">{inr(lineMath(l).total)}</td>
                    <td className="p-1.5"><Button size="icon" variant="ghost" type="button" aria-label="Remove line" onClick={() => setLines((ls) => ls.filter((x) => x.key !== l.key))}><Trash2 className="h-4 w-4" /></Button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="ml-auto w-full max-w-xs space-y-1 text-sm">
          <Row label="Subtotal" value={inr(totals.sub)} />
          <Row label="Discount" value={`− ${inr(totals.disc)}`} />
          <Row label="Tax" value={inr(totals.tax)} />
          <div className="flex justify-between border-t pt-2 font-medium"><span>Total</span><span>{inr(totals.sub - totals.disc + totals.tax)}</span></div>
          <p className="pt-1 text-xs text-muted-foreground">Totals are recalculated by the server when saved.</p>
        </div>

        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button disabled={invalid || m.isPending || !!appt.data?.invoice} onClick={() => m.mutate()}>{m.isPending ? "Saving…" : "Create draft invoice"}</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return <div className="flex justify-between text-muted-foreground"><span>{label}</span><span className="text-foreground">{value}</span></div>;
}

function InvoiceDialog({ branchId, invoiceId, onClose, canVoid }: { branchId: string; invoiceId: string; onClose: () => void; canVoid: boolean }) {
  const getFn = useServerFn(getInvoice);
  const issueFn = useServerFn(issueInvoice);
  const payFn = useServerFn(recordPayment);
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["invoice", invoiceId], queryFn: () => getFn({ data: { branchId, invoiceId } }) });
  const [amount, setAmount] = useState("");
  const [method, setMethod] = useState<"cash" | "card" | "upi" | "bank_transfer">("cash");
  const [reference, setReference] = useState("");
  const [payKey, setPayKey] = useState(() => crypto.randomUUID());
  const voidFn = useServerFn(voidInvoice);
  const [voiding, setVoiding] = useState(false);
  const [voidReason, setVoidReason] = useState("");

  const refresh = () => { qc.invalidateQueries({ queryKey: ["invoice", invoiceId] }); qc.invalidateQueries({ queryKey: ["invoices"] }); qc.invalidateQueries({ queryKey: ["dash"] }); qc.invalidateQueries({ queryKey: ["cash"] }); };
  const issueM = useMutation({ mutationFn: () => issueFn({ data: { branchId, invoiceId } }), onSuccess: () => { toast.success("Invoice issued"); refresh(); }, onError: (e) => toast.error(friendlyError(e)) });
  const payM = useMutation({
    mutationFn: () => payFn({ data: { branchId, invoiceId, amount: Number(amount), method, reference, idempotencyKey: payKey } }),
    onSuccess: () => { toast.success("Payment recorded"); setAmount(""); setReference(""); setPayKey(crypto.randomUUID()); refresh(); },
    onError: (e) => toast.error(friendlyError(e)),
  });

  const voidM = useMutation({
    mutationFn: () => voidFn({ data: { branchId, invoiceId, reason: voidReason.trim() } }),
    onSuccess: () => { toast.success("Invoice voided"); setVoiding(false); setVoidReason(""); refresh(); },
    onError: (e) => toast.error(friendlyError(e)),
  });

  const d = q.data;
  const inv = d?.invoice;
  const balance = inv ? round2(Number(inv.total) - Number(d.paid)) : 0;
  useEffect(() => { if (inv && amount === "" && balance > 0) setAmount(String(balance)); }, [inv?.id, balance]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[90vh] max-w-3xl overflow-y-auto">
        {q.isPending && <Skeleton className="h-72" />}
        {q.isError && <p className="text-sm text-destructive">Couldn't load this invoice.</p>}
        {d && inv && (
          <>
            <DialogHeader>
              <DialogTitle className="flex flex-wrap items-center gap-3 font-display text-2xl">
                {inv.number ?? "Draft invoice"}
                <Badge variant="secondary">{inv.status === "issued" ? (balance <= 0 ? "Paid" : Number(d.paid) > 0 ? "Partially paid" : "Unpaid") : statusLabel(inv.status)}</Badge>
              </DialogTitle>
            </DialogHeader>
            {inv.status === "void" && (
              <div className="rounded-md border border-destructive/40 bg-destructive/5 p-3 text-sm">
                <p className="font-medium text-destructive">Voided {inv.voided_at ? dateTimeAt(inv.voided_at) : ""}</p>
                {inv.void_reason && <p className="mt-1 text-muted-foreground">Reason: {inv.void_reason}</p>}
                <p className="mt-1 text-xs text-muted-foreground">Kept for your records. It no longer counts toward sales and can't take payments.</p>
              </div>
            )}
            <div className="grid gap-4 text-sm sm:grid-cols-2">
              <div><p className="eyebrow">Billed to</p><p className="mt-1 font-medium">{d.customer?.full_name}</p><p className="text-muted-foreground">{d.customer?.phone} {d.customer?.email && `· ${d.customer.email}`}</p></div>
              <div className="sm:text-right"><p className="eyebrow">Studio</p><p className="mt-1 font-medium">{d.branch?.name}</p><p className="text-muted-foreground">{inv.issued_at ? `Issued ${dateTimeAt(inv.issued_at)}` : "Not issued yet"}</p></div>
            </div>

            <Table>
              <TableHeader><TableRow><TableHead>Item</TableHead><TableHead className="text-right">Qty</TableHead><TableHead className="text-right">Price</TableHead><TableHead className="text-right">Discount</TableHead><TableHead className="text-right">Tax</TableHead><TableHead className="text-right">Total</TableHead></TableRow></TableHeader>
              <TableBody>
                {d.items.map((it: any) => (
                  <TableRow key={it.id}><TableCell>{it.description}<p className="text-xs text-muted-foreground">{statusLabel(it.line_type)}</p></TableCell><TableCell className="text-right">{Number(it.quantity)}</TableCell><TableCell className="text-right">{inr(it.unit_price)}</TableCell><TableCell className="text-right">{inr(it.discount_amount)}</TableCell><TableCell className="text-right">{inr(it.tax_amount)} <span className="text-xs text-muted-foreground">({Number(it.tax_rate)}%)</span></TableCell><TableCell className="text-right">{inr(it.line_total)}</TableCell></TableRow>
                ))}
              </TableBody>
            </Table>

            <div className="ml-auto w-full max-w-xs space-y-1 text-sm">
              <Row label="Subtotal" value={inr(inv.subtotal)} />
              <Row label="Discount" value={`− ${inr(inv.discount_total)}`} />
              <Row label="Tax" value={inr(inv.tax_total)} />
              <div className="flex justify-between border-t pt-2 font-medium"><span>Total</span><span>{inr(inv.total)}</span></div>
              <Row label="Paid" value={inr(d.paid)} />
              <div className="flex justify-between font-medium"><span>Balance due</span><span>{inr(Math.max(0, balance))}</span></div>
            </div>

            {d.payments.length > 0 && (
              <div>
                <p className="eyebrow">Payments</p>
                <ul className="mt-2 divide-y rounded-md border text-sm">
                  {d.payments.map((p: any) => <li key={p.id} className="flex justify-between p-2.5"><span>{dateTimeAt(p.received_at)} · {statusLabel(p.method)}{p.reference && ` · ${p.reference}`}</span><span>{inr(p.amount)}</span></li>)}
                </ul>
              </div>
            )}

            {inv.status === "draft" && (
              <div className="flex items-center justify-between rounded-md bg-muted p-3 text-sm">
                <span>Issue this invoice to assign a number and accept payments. Issued invoices can't be edited.</span>
                <Button disabled={issueM.isPending} onClick={() => issueM.mutate()}>{issueM.isPending ? "Issuing…" : "Issue invoice"}</Button>
              </div>
            )}

            {inv.status === "issued" && balance > 0 && (
              <form className="grid gap-3 rounded-md border p-4 sm:grid-cols-4" onSubmit={(e) => { e.preventDefault(); payM.mutate(); }}>
                <p className="eyebrow sm:col-span-4">Record payment</p>
                <div><Label>Amount (₹)</Label><Input type="number" min="0.01" max={balance} step="0.01" required value={amount} onChange={(e) => setAmount(e.target.value)} className="mt-1.5" /></div>
                <div><Label>Method</Label><select className={select + " mt-1.5 py-2"} value={method} onChange={(e) => setMethod(e.target.value as any)}><option value="cash">Cash</option><option value="upi">UPI</option><option value="card">Card</option><option value="bank_transfer">Bank transfer</option></select></div>
                <div><Label>Reference</Label><Input value={reference} onChange={(e) => setReference(e.target.value)} placeholder={method === "cash" ? "Optional" : "Txn / UTR no."} className="mt-1.5" /></div>
                <Button type="submit" className="self-end" disabled={payM.isPending || !(Number(amount) > 0) || Number(amount) > balance}>{payM.isPending ? "Recording…" : "Record"}</Button>
                {method === "cash" && <p className="text-xs text-muted-foreground sm:col-span-4">Cash payments are added to the open cash register session, if one is open.</p>}
              </form>
            )}

            {canVoid && inv.status !== "void" && (
              voiding ? (
                <form className="space-y-2 rounded-md border border-destructive/40 p-4" onSubmit={(e) => { e.preventDefault(); voidM.mutate(); }}>
                  <Label>Why is this invoice being voided?</Label>
                  <Textarea required minLength={3} maxLength={300} value={voidReason} onChange={(e) => setVoidReason(e.target.value)} placeholder="e.g. Billed to the wrong customer" />
                  <p className="text-xs text-muted-foreground">The invoice and its number are kept for your records. This can't be undone{inv.status === "issued" ? "; create a new invoice if the customer still needs to be billed" : ""}.</p>
                  <div className="flex justify-end gap-2">
                    <Button type="button" variant="ghost" onClick={() => setVoiding(false)}>Keep invoice</Button>
                    <Button type="submit" variant="destructive" disabled={voidM.isPending || voidReason.trim().length < 3}>{voidM.isPending ? "Voiding…" : "Void invoice"}</Button>
                  </div>
                </form>
              ) : Number(d.paid) > 0 ? (
                <p className="text-xs text-muted-foreground">This invoice has payments recorded, so it can't be voided.</p>
              ) : (
                <div className="flex justify-start"><Button variant="ghost" className="text-destructive" onClick={() => setVoiding(true)}><Ban className="mr-1 h-4 w-4" />Void invoice</Button></div>
              )
            )}

            {(inv.status === "issued" || (inv.status === "void" && inv.number)) && (
              <div className="flex flex-wrap justify-end gap-2">
                <Button variant="outline" onClick={() => printReceipt(d)}><Printer className="mr-1 h-4 w-4" />Print / save as PDF</Button>
                <Button variant="outline" onClick={() => downloadReceipt(d)}><Download className="mr-1 h-4 w-4" />Download receipt</Button>
              </div>
            )}
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

// ---------------------------------------------------------------- receipt document

const esc = (v: unknown) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

function receiptHtml(d: any) {
  const inv = d.invoice;
  const company = d.company ?? {};
  const paid = Number(d.paid);
  const balance = Math.max(0, round2(Number(inv.total) - paid));
  const addr = d.branch?.address ? [d.branch.address.line1, d.branch.address.city].filter(Boolean).join(", ") : "";
  const rows = d.items.map((it: any) => `<tr><td>${esc(it.description)}</td><td class="r">${Number(it.quantity)}</td><td class="r">${inr(it.unit_price)}</td><td class="r">${inr(it.discount_amount)}</td><td class="r">${inr(it.tax_amount)}</td><td class="r">${inr(it.line_total)}</td></tr>`).join("");
  const pays = d.payments.map((p: any) => `<tr><td>${esc(dateTimeAt(p.received_at))}</td><td>${esc(statusLabel(p.method))}${p.reference ? " · " + esc(p.reference) : ""}</td><td class="r">${inr(p.amount)}</td></tr>`).join("");
  return `<!doctype html><html><head><meta charset="utf-8"><title>Receipt ${esc(inv.number)}</title>
<style>
body{font-family:Georgia,serif;color:#202522;max-width:720px;margin:32px auto;padding:0 24px}
h1{font-weight:500;margin:0;font-size:28px}.muted{color:#68716C;font-size:13px}
.head{display:flex;justify-content:space-between;border-bottom:1px solid #B69A68;padding-bottom:16px;margin-bottom:20px}
table{width:100%;border-collapse:collapse;font-family:Arial,sans-serif;font-size:13px;margin-top:12px}
th{text-align:left;color:#68716C;font-weight:normal;border-bottom:1px solid #E3E7E2;padding:6px 4px}
td{padding:6px 4px;border-bottom:1px solid #E3E7E2}.r{text-align:right}
.tot{width:260px;margin-left:auto;margin-top:12px;font-family:Arial,sans-serif;font-size:13px}
.tot div{display:flex;justify-content:space-between;padding:3px 0}.big{font-weight:bold;border-top:1px solid #202522;margin-top:4px;padding-top:6px!important}
.stamp{display:inline-block;margin-top:16px;padding:4px 10px;border:1px solid #183D35;color:#183D35;font-family:Arial,sans-serif;font-size:12px;letter-spacing:.1em}
@media print{body{margin:0}}
</style></head><body>
<div class="head"><div><h1>${esc(company.legal_name || company.company_name || "Aurelia Unisex Salon")}</h1>
<div class="muted">${esc(d.branch?.name)}${addr ? " · " + esc(addr) : ""}${d.branch?.phone ? " · " + esc(d.branch.phone) : ""}</div>
${company.tax_registration ? `<div class="muted">GSTIN ${esc(company.tax_registration)}</div>` : ""}</div>
<div style="text-align:right"><div class="muted">TAX INVOICE / RECEIPT</div><div style="font-size:18px">${esc(inv.number)}</div><div class="muted">${esc(dateTimeAt(inv.issued_at))}</div></div></div>
<div class="muted">Billed to</div><div>${esc(d.customer?.full_name)}</div><div class="muted">${esc(d.customer?.phone)}${d.customer?.email ? " · " + esc(d.customer.email) : ""}</div>
<table><thead><tr><th>Item</th><th class="r">Qty</th><th class="r">Price</th><th class="r">Discount</th><th class="r">Tax</th><th class="r">Total</th></tr></thead><tbody>${rows}</tbody></table>
<div class="tot"><div><span>Subtotal</span><span>${inr(inv.subtotal)}</span></div><div><span>Discount</span><span>− ${inr(inv.discount_total)}</span></div><div><span>Tax</span><span>${inr(inv.tax_total)}</span></div>
<div class="big"><span>Total</span><span>${inr(inv.total)}</span></div><div><span>Paid</span><span>${inr(paid)}</span></div><div class="big"><span>Balance due</span><span>${inr(balance)}</span></div></div>
${pays ? `<table><thead><tr><th>Payment date</th><th>Method</th><th class="r">Amount</th></tr></thead><tbody>${pays}</tbody></table>` : ""}
<div class="stamp">${inv.status === "void" ? "VOID — NOT PAYABLE" + (inv.void_reason ? " · " + esc(inv.void_reason) : "") : balance <= 0 ? "PAID IN FULL" : paid > 0 ? "PARTIALLY PAID" : "PAYMENT DUE"}</div>
<p class="muted" style="margin-top:28px">Thank you for visiting. This is a computer-generated receipt.</p>
</body></html>`;
}

function downloadReceipt(d: any) {
  const blob = new Blob([receiptHtml(d)], { type: "text/html" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `receipt-${String(d.invoice.number ?? d.invoice.id).replace(/[^\w-]+/g, "-")}.html`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function printReceipt(d: any) {
  const w = window.open("", "_blank", "width=820,height=1000");
  if (!w) { toast.error("Allow pop-ups to print the receipt."); return; }
  w.document.write(receiptHtml(d));
  w.document.close();
  w.focus();
  setTimeout(() => w.print(), 300);
}
