import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { toast } from "sonner";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { getAdminCatalogue, saveService } from "@/lib/salon.functions";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Skeleton } from "@/components/ui/skeleton";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { friendlyError, inr, statusLabel } from "@/lib/format";

type Variant = {
  id?: string | null; key: string; name: string; price: number; duration_minutes: number; buffer_minutes: number;
  tax_rate: number; tax_inclusive: boolean; online_bookable: boolean; active: boolean;
};
type Service = {
  id?: string | null; category_id: string; name: string; description: string;
  audience: "unisex" | "men" | "women" | "children"; active: boolean; variants: Variant[];
};

const key = () => Math.random().toString(36).slice(2);
const blankVariant = (): Variant => ({ key: key(), name: "Standard", price: 0, duration_minutes: 30, buffer_minutes: 10, tax_rate: 18, tax_inclusive: false, online_bookable: true, active: true });
const selectCls = "mt-1.5 w-full rounded-md border bg-background px-3 py-2 text-sm";

export function CatalogueEditor({ branchId, canEdit }: { branchId: string; canEdit: boolean }) {
  const fn = useServerFn(getAdminCatalogue);
  const q = useQuery({ queryKey: ["admin-catalogue", branchId], queryFn: () => fn({ data: { branchId } }) });
  const [editing, setEditing] = useState<Service | null>(null);
  const [category, setCategory] = useState("all");
  const [search, setSearch] = useState("");

  if (q.isPending) return <Skeleton className="h-96" />;
  if (q.isError) return <p className="text-sm text-destructive">Couldn't load services.</p>;
  const cats = q.data.categories as any[];
  const services = (q.data.services as any[])
    .filter((s) => category === "all" || s.category_id === category)
    .filter((s) => !search || s.name.toLowerCase().includes(search.toLowerCase()));

  const open = (s?: any) => setEditing(s ? {
    id: s.id, category_id: s.category_id, name: s.name, description: s.description ?? "", audience: s.audience, active: s.active,
    variants: s.variants.length ? s.variants.map((v: any) => ({ ...v, key: key(), price: Number(v.price), tax_rate: Number(v.tax_rate) })) : [blankVariant()],
  } : { category_id: cats[0]?.id ?? "", name: "", description: "", audience: "unisex", active: true, variants: [blankVariant()] });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <select value={category} onChange={(e) => setCategory(e.target.value)} className="rounded-md border bg-card px-3 py-1.5 text-sm">
          <option value="all">All categories</option>
          {cats.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
        <Input placeholder="Search services" value={search} onChange={(e) => setSearch(e.target.value)} className="w-56 bg-card" />
        {canEdit && <Button size="sm" className="ml-auto" onClick={() => open()}><Plus className="mr-1 h-4 w-4" />New service</Button>}
      </div>
      {!canEdit && <p className="rounded-md bg-muted p-3 text-sm text-muted-foreground">Only owners and managers can change services and prices.</p>}
      <p className="text-xs text-muted-foreground">Prices and durations shown are for the selected studio. Changes apply to new bookings and invoices only — existing ones keep the price they were made at.</p>

      <div className="space-y-3">
        {services.length === 0 && <p className="surface p-8 text-center text-sm text-muted-foreground">No services match.</p>}
        {services.map((s) => (
          <div key={s.id} className="surface p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <p className="font-display text-xl">{s.name}</p>
                  {!s.active && <Badge variant="secondary">Hidden</Badge>}
                </div>
                <p className="text-xs text-muted-foreground">{s.category} · {statusLabel(s.audience)}</p>
              </div>
              {canEdit && <Button size="sm" variant="outline" onClick={() => open(s)}><Pencil className="mr-1 h-3.5 w-3.5" />Edit</Button>}
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              {s.variants.length === 0 && <span className="text-xs text-muted-foreground">Not offered at this studio</span>}
              {s.variants.map((v: any) => (
                <span key={v.id} className={`rounded-full border px-3 py-1 text-xs ${v.active ? "" : "opacity-50 line-through"}`}>
                  {v.name} · {inr(v.price)} · {v.duration_minutes} min{!v.online_bookable && " · desk only"}
                </span>
              ))}
            </div>
          </div>
        ))}
      </div>

      {editing && <ServiceDialog branchId={branchId} categories={cats} initial={editing} onClose={() => setEditing(null)} />}
    </div>
  );
}

function ServiceDialog({ branchId, categories, initial, onClose }: { branchId: string; categories: any[]; initial: Service; onClose: () => void }) {
  const [s, setS] = useState<Service>(initial);
  const save = useServerFn(saveService);
  const qc = useQueryClient();
  const m = useMutation({
    mutationFn: () => save({ data: { branchId, service: { ...s, variants: s.variants.map(({ key: _k, ...v }) => ({ ...v, id: v.id ?? null })) } } }),
    onSuccess: () => {
      toast.success("Service saved");
      qc.invalidateQueries({ queryKey: ["admin-catalogue"] });
      qc.invalidateQueries({ queryKey: ["catalogue"] });
      onClose();
    },
    onError: (e) => toast.error(friendlyError(e)),
  });
  const upd = (k: string, patch: Partial<Variant>) => setS((x) => ({ ...x, variants: x.variants.map((v) => (v.key === k ? { ...v, ...patch } : v)) }));
  const names = s.variants.map((v) => v.name.trim().toLowerCase());
  const invalid = s.name.trim().length < 2 || !s.category_id || s.variants.length === 0 ||
    s.variants.some((v) => !v.name.trim() || v.price < 0 || v.duration_minutes < 5 || v.buffer_minutes < 0 || v.tax_rate < 0 || v.tax_rate > 100) ||
    new Set(names).size !== names.length;

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[90vh] max-w-4xl overflow-y-auto">
        <DialogHeader><DialogTitle className="font-display text-2xl">{s.id ? "Edit service" : "New service"}</DialogTitle></DialogHeader>
        <form onSubmit={(e) => { e.preventDefault(); if (!invalid) m.mutate(); }} className="space-y-5">
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="sm:col-span-2"><Label>Name</Label><Input required minLength={2} maxLength={120} value={s.name} onChange={(e) => setS({ ...s, name: e.target.value })} className="mt-1.5" /></div>
            <div><Label>Category</Label><select className={selectCls} value={s.category_id} onChange={(e) => setS({ ...s, category_id: e.target.value })}>{categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></div>
            <div><Label>For</Label><select className={selectCls} value={s.audience} onChange={(e) => setS({ ...s, audience: e.target.value as Service["audience"] })}>{["unisex", "women", "men", "children"].map((a) => <option key={a} value={a}>{statusLabel(a)}</option>)}</select></div>
            <label className="flex items-center gap-2 self-end pb-2 text-sm"><Switch checked={s.active} onCheckedChange={(c) => setS({ ...s, active: c })} />Show on website and booking</label>
            <div className="sm:col-span-3"><Label>Description</Label><Textarea maxLength={1000} value={s.description} onChange={(e) => setS({ ...s, description: e.target.value })} className="mt-1.5" /></div>
          </div>

          <div>
            <div className="flex items-center justify-between">
              <Label>Options & prices at this studio</Label>
              <Button type="button" size="sm" variant="outline" onClick={() => setS({ ...s, variants: [...s.variants, blankVariant()] })}><Plus className="mr-1 h-3.5 w-3.5" />Add option</Button>
            </div>
            <div className="mt-2 space-y-3">
              {s.variants.map((v) => (
                <div key={v.key} className="grid gap-3 rounded-md border p-3 sm:grid-cols-6">
                  <div className="sm:col-span-2"><Label className="text-xs">Option name</Label><Input value={v.name} maxLength={80} onChange={(e) => upd(v.key, { name: e.target.value })} className="mt-1" /></div>
                  <div><Label className="text-xs">Price (₹)</Label><Input type="number" min="0" step="0.01" value={v.price} onChange={(e) => upd(v.key, { price: Number(e.target.value) })} className="mt-1" /></div>
                  <div><Label className="text-xs">Duration (min)</Label><Input type="number" min="5" step="5" value={v.duration_minutes} onChange={(e) => upd(v.key, { duration_minutes: Number(e.target.value) })} className="mt-1" /></div>
                  <div><Label className="text-xs">Clean-up (min)</Label><Input type="number" min="0" step="5" value={v.buffer_minutes} onChange={(e) => upd(v.key, { buffer_minutes: Number(e.target.value) })} className="mt-1" /></div>
                  <div><Label className="text-xs">Tax %</Label><Input type="number" min="0" max="100" step="0.01" value={v.tax_rate} onChange={(e) => upd(v.key, { tax_rate: Number(e.target.value) })} className="mt-1" /></div>
                  <div className="flex flex-wrap items-center gap-4 text-xs sm:col-span-6">
                    <label className="flex items-center gap-2"><Switch checked={v.online_bookable} onCheckedChange={(c) => upd(v.key, { online_bookable: c })} />Bookable online</label>
                    <label className="flex items-center gap-2"><Switch checked={v.tax_inclusive} onCheckedChange={(c) => upd(v.key, { tax_inclusive: c })} />Price includes tax</label>
                    <label className="flex items-center gap-2"><Switch checked={v.active} onCheckedChange={(c) => upd(v.key, { active: c })} />Active</label>
                    {!v.id && s.variants.length > 1 && (
                      <Button type="button" size="sm" variant="ghost" className="ml-auto" onClick={() => setS({ ...s, variants: s.variants.filter((x) => x.key !== v.key) })}><Trash2 className="mr-1 h-3.5 w-3.5" />Remove</Button>
                    )}
                  </div>
                </div>
              ))}
            </div>
            <p className="mt-2 text-xs text-muted-foreground">Saved options can't be deleted because past bookings use them — turn off “Active” to retire one.</p>
            {new Set(names).size !== names.length && <p className="mt-1 text-xs text-destructive">Each option needs a different name.</p>}
          </div>

          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={onClose}>Cancel</Button>
            <Button type="submit" disabled={invalid || m.isPending}>{m.isPending ? "Saving…" : "Save service"}</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
