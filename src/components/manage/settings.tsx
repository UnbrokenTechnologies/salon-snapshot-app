import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { getAdminOverview, saveSettings } from "@/lib/salon.functions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Skeleton } from "@/components/ui/skeleton";
import { dateTimeAt, friendlyError, statusLabel } from "@/lib/format";

const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
type Day = { weekday: number; open: boolean; opens_at: string; closes_at: string };

export function SettingsEditor({ branchId, canEdit }: { branchId: string; canEdit: boolean }) {
  const fn = useServerFn(getAdminOverview);
  const save = useServerFn(saveSettings);
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["admin-overview", branchId], queryFn: () => fn({ data: { branchId } }) });

  const [branch, setBranch] = useState({ name: "", phone: "", line1: "", city: "", postal_code: "", hold_minutes: 15, deposit_percent: 0, cancellation_hours: 24 });
  const [company, setCompany] = useState({ company_name: "", legal_name: "", email: "", phone: "", tax_registration: "" });
  const [days, setDays] = useState<Day[]>([]);

  useEffect(() => {
    const d = q.data;
    if (!d) return;
    const b = d.branches.find((x: any) => x.id === branchId) ?? {};
    const bp = b.booking_policy ?? {};
    setBranch({
      name: b.name ?? "", phone: b.phone ?? "", line1: b.address?.line1 ?? "", city: b.address?.city ?? "", postal_code: b.address?.postal_code ?? "",
      hold_minutes: Number(bp.hold_minutes ?? 15), deposit_percent: Number(bp.deposit_percent ?? 0), cancellation_hours: Number(bp.cancellation_hours ?? 24),
    });
    const c = d.company ?? {};
    setCompany({ company_name: c.company_name ?? "", legal_name: c.legal_name ?? "", email: c.email ?? "", phone: c.phone ?? "", tax_registration: c.tax_registration ?? "" });
    setDays(DAYS.map((_, i) => {
      const h = d.hours.find((x: any) => x.weekday === i);
      return { weekday: i, open: !!h, opens_at: h?.opens_at?.slice(0, 5) ?? "10:00", closes_at: h?.closes_at?.slice(0, 5) ?? "20:00" };
    }));
  }, [q.data, branchId]);

  const m = useMutation({
    mutationFn: () => save({ data: {
      branchId,
      branch: {
        name: branch.name, phone: branch.phone,
        address: { line1: branch.line1, city: branch.city, postal_code: branch.postal_code },
        booking_policy: { hold_minutes: branch.hold_minutes, deposit_percent: branch.deposit_percent, cancellation_hours: branch.cancellation_hours },
      },
      hours: days.filter((d) => d.open).map((d) => ({ weekday: d.weekday, opens_at: d.opens_at, closes_at: d.closes_at })),
      company,
    } }),
    onSuccess: () => {
      toast.success("Settings saved");
      qc.invalidateQueries({ queryKey: ["admin-overview"] });
      qc.invalidateQueries({ queryKey: ["catalogue"] });
      qc.invalidateQueries({ queryKey: ["access"] });
    },
    onError: (e) => toast.error(friendlyError(e)),
  });

  if (q.isPending) return <Skeleton className="h-96" />;
  if (q.isError) return <p className="text-sm text-destructive">Couldn't load settings.</p>;

  const badHours = days.some((d) => d.open && d.closes_at <= d.opens_at);
  const invalid = branch.name.trim().length < 2 || company.company_name.trim().length < 2 || badHours ||
    branch.hold_minutes < 5 || branch.hold_minutes > 60 || branch.deposit_percent < 0 || branch.deposit_percent > 100 || branch.cancellation_hours < 0;

  return (
    <form onSubmit={(e) => { e.preventDefault(); if (!invalid) m.mutate(); }} className="space-y-6">
      {!canEdit && <p className="rounded-md bg-muted p-3 text-sm text-muted-foreground">Only owners and managers can change settings.</p>}
      <fieldset disabled={!canEdit || m.isPending} className="space-y-6">
        <section className="surface grid gap-4 p-5 sm:grid-cols-2">
          <p className="eyebrow sm:col-span-2">Business</p>
          <F label="Salon name"><Input value={company.company_name} onChange={(e) => setCompany({ ...company, company_name: e.target.value })} required /></F>
          <F label="Legal name (on invoices)"><Input value={company.legal_name} onChange={(e) => setCompany({ ...company, legal_name: e.target.value })} /></F>
          <F label="Email"><Input type="email" value={company.email} onChange={(e) => setCompany({ ...company, email: e.target.value })} /></F>
          <F label="Phone"><Input value={company.phone} onChange={(e) => setCompany({ ...company, phone: e.target.value })} /></F>
          <F label="GSTIN / tax registration"><Input value={company.tax_registration} maxLength={30} onChange={(e) => setCompany({ ...company, tax_registration: e.target.value })} /></F>
        </section>

        <section className="surface grid gap-4 p-5 sm:grid-cols-3">
          <p className="eyebrow sm:col-span-3">This studio</p>
          <F label="Studio name"><Input value={branch.name} onChange={(e) => setBranch({ ...branch, name: e.target.value })} required /></F>
          <F label="Phone"><Input value={branch.phone} onChange={(e) => setBranch({ ...branch, phone: e.target.value })} /></F>
          <F label="PIN code"><Input value={branch.postal_code} maxLength={12} onChange={(e) => setBranch({ ...branch, postal_code: e.target.value })} /></F>
          <div className="sm:col-span-2"><F label="Address"><Input value={branch.line1} onChange={(e) => setBranch({ ...branch, line1: e.target.value })} /></F></div>
          <F label="City"><Input value={branch.city} onChange={(e) => setBranch({ ...branch, city: e.target.value })} /></F>
        </section>

        <section className="surface grid gap-4 p-5 sm:grid-cols-3">
          <p className="eyebrow sm:col-span-3">Booking rules</p>
          <F label="Hold a slot for (minutes)"><Input type="number" min={5} max={60} value={branch.hold_minutes} onChange={(e) => setBranch({ ...branch, hold_minutes: Number(e.target.value) })} /></F>
          <F label="Deposit shown at booking (%)"><Input type="number" min={0} max={100} value={branch.deposit_percent} onChange={(e) => setBranch({ ...branch, deposit_percent: Number(e.target.value) })} /></F>
          <F label="Free cancellation up to (hours before)"><Input type="number" min={0} max={168} value={branch.cancellation_hours} onChange={(e) => setBranch({ ...branch, cancellation_hours: Number(e.target.value) })} /></F>
        </section>

        <section className="surface p-5">
          <p className="eyebrow">Opening hours</p>
          <div className="mt-3 divide-y">
            {days.map((d) => (
              <div key={d.weekday} className="flex flex-wrap items-center gap-3 py-2.5">
                <span className="w-28 text-sm">{DAYS[d.weekday]}</span>
                <label className="flex items-center gap-2 text-sm"><Switch checked={d.open} onCheckedChange={(c) => setDays(days.map((x) => (x.weekday === d.weekday ? { ...x, open: c } : x)))} />{d.open ? "Open" : "Closed"}</label>
                {d.open && (
                  <>
                    <Input type="time" value={d.opens_at} onChange={(e) => setDays(days.map((x) => (x.weekday === d.weekday ? { ...x, opens_at: e.target.value } : x)))} className="w-32" />
                    <span className="text-muted-foreground">to</span>
                    <Input type="time" value={d.closes_at} onChange={(e) => setDays(days.map((x) => (x.weekday === d.weekday ? { ...x, closes_at: e.target.value } : x)))} className="w-32" />
                    {d.closes_at <= d.opens_at && <span className="text-xs text-destructive">Closing must be after opening</span>}
                  </>
                )}
              </div>
            ))}
          </div>
          <p className="mt-2 text-xs text-muted-foreground">Existing appointments aren't moved when hours change. Staff shifts are managed separately.</p>
        </section>
      </fieldset>

      {canEdit && <div className="flex justify-end"><Button type="submit" disabled={invalid || m.isPending}>{m.isPending ? "Saving…" : "Save settings"}</Button></div>}

      <section className="surface p-5">
        <p className="eyebrow">Recent changes</p>
        <ul className="mt-3 divide-y text-sm">
          {q.data.audit.length === 0 && <li className="py-2 text-muted-foreground">No changes recorded yet.</li>}
          {q.data.audit.slice(0, 15).map((a: any) => (
            <li key={a.id} className="flex justify-between gap-3 py-2"><span>{statusLabel(a.action.replace(".", " "))}</span><span className="text-muted-foreground">{dateTimeAt(a.at)}</span></li>
          ))}
        </ul>
      </section>
    </form>
  );
}

function F({ label, children }: { label: string; children: React.ReactNode }) {
  return <div><Label>{label}</Label><div className="mt-1.5">{children}</div></div>;
}
