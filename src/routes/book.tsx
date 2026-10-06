import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useMemo, useState } from "react";
import { z } from "zod";
import { toast } from "sonner";
import { Check, Clock, Loader2 } from "lucide-react";
import { getAvailability, getCatalogue, createHold, confirmHold } from "@/lib/salon.functions";
import { SiteShell } from "@/components/site/site-chrome";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Skeleton } from "@/components/ui/skeleton";
import { useAuth } from "@/hooks/useAuth";
import { dateTimeAt, friendlyError, inr, timeAt, todayISO } from "@/lib/format";

export const Route = createFileRoute("/book")({
  validateSearch: z.object({ variant: z.string().optional(), branch: z.string().optional() }),
  head: () => ({
    meta: [
      { title: "Book an Appointment — Aurelia Unisex Salon" },
      { name: "description", content: "Choose services, see live availability and book at Aurelia in Bandra or Powai." },
      { property: "og:title", content: "Book at Aurelia Unisex Salon" },
      { property: "og:description", content: "Live availability, held for you while you confirm." },
    ],
  }),
  component: BookPage,
});

const STEPS = ["Studio", "Services", "Time", "Details", "Confirm"];

function addDays(iso: string, n: number) {
  const d = new Date(iso + "T00:00:00");
  d.setDate(d.getDate() + n);
  return d.toLocaleDateString("en-CA");
}

function BookPage() {
  const params = Route.useSearch();
  const { user } = useAuth();
  const fetchCatalogue = useServerFn(getCatalogue);
  const fetchAvail = useServerFn(getAvailability);
  const hold = useServerFn(createHold);
  const confirm = useServerFn(confirmHold);
  const { data: cat, isPending } = useQuery({ queryKey: ["catalogue"], queryFn: () => fetchCatalogue() });

  const [step, setStep] = useState(0);
  const [branchId, setBranchId] = useState<string | undefined>(params.branch);
  const [selected, setSelected] = useState<string[]>(params.variant ? [params.variant] : []);
  const [date, setDate] = useState(todayISO());
  const [slot, setSlot] = useState<{ starts_at: string; staff_name: string } | null>(null);
  const [details, setDetails] = useState({ fullName: "", phone: "", email: "", note: "", marketing: false });
  const [appt, setAppt] = useState<any>(null);
  const [now, setNow] = useState(Date.now());

  useEffect(() => {
    if (params.branch && params.variant) setStep(2);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (user) setDetails((d) => ({ ...d, email: d.email || user.email || "", fullName: d.fullName || (user.user_metadata?.["full_name"] ?? "") }));
  }, [user]);

  useEffect(() => {
    if (!appt || appt.status !== "held") return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [appt]);

  const branch = cat?.branches?.find((b: any) => b.id === branchId);
  const variants = useMemo(() => {
    const list: any[] = [];
    for (const s of cat?.services ?? []) for (const v of s.variants) if (v.branch_id === branchId && v.online_bookable) list.push({ ...v, service: s.name, category: s.category });
    return list;
  }, [cat, branchId]);
  const chosen = variants.filter((v) => selected.includes(v.id));
  const total = chosen.reduce((s, v) => s + Number(v.price), 0);
  const minutes = chosen.reduce((s, v) => s + v.duration_minutes, 0);

  const avail = useQuery({
    queryKey: ["availability", branchId, selected, date],
    queryFn: () => fetchAvail({ data: { branchId: branchId!, variantIds: selected, date } }),
    enabled: step === 2 && !!branchId && selected.length > 0,
  });

  const holdM = useMutation({
    mutationFn: () =>
      hold({ data: { branchId: branchId!, startsAt: slot!.starts_at, note: details.note, items: selected.map((id) => ({ variantId: id })), customer: details } }),
    onSuccess: (res) => { setAppt(res); setStep(4); },
    onError: (e) => { toast.error(friendlyError(e)); if (String(e).includes("SLOT_TAKEN")) { setSlot(null); setStep(2); avail.refetch(); } },
  });

  const confirmM = useMutation({
    mutationFn: () => confirm({ data: { appointmentId: appt.id } }),
    onSuccess: (res) => setAppt(res),
    onError: (e) => toast.error(friendlyError(e)),
  });

  const remaining = appt?.hold_expires_at ? Math.max(0, Math.floor((new Date(appt.hold_expires_at).getTime() - now) / 1000)) : 0;

  return (
    <SiteShell>
      <section className="mx-auto max-w-5xl px-5 py-12">
        <p className="eyebrow">Book</p>
        <h1 className="mt-3 font-display text-5xl">Reserve your appointment</h1>

        <ol className="mt-8 flex flex-wrap gap-2">
          {STEPS.map((s, i) => (
            <li key={s} className={`flex items-center gap-2 rounded-full border px-3 py-1 text-xs ${i === step ? "border-primary bg-primary text-primary-foreground" : i < step ? "border-gold text-foreground" : "bg-card text-muted-foreground"}`}>
              {i < step ? <Check className="h-3 w-3" /> : <span>{i + 1}</span>} {s}
            </li>
          ))}
        </ol>

        <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_300px]">
          <div className="surface min-w-0 p-6">
            {isPending && <Skeleton className="h-60" />}

            {!isPending && step === 0 && (
              <div className="grid gap-4 sm:grid-cols-2">
                {(cat?.branches ?? []).map((b: any) => (
                  <button key={b.id} onClick={() => { setBranchId(b.id); setSelected([]); setStep(1); }} className={`rounded-lg border p-5 text-left transition hover:border-gold ${b.id === branchId ? "border-gold bg-gold-soft" : ""}`}>
                    <p className="font-display text-2xl">{b.name}</p>
                    <p className="mt-1 text-sm text-muted-foreground">{b.address?.city ?? "Mumbai"}</p>
                  </button>
                ))}
              </div>
            )}

            {step === 1 && (
              <div>
                <h2 className="font-display text-2xl">Choose services</h2>
                <ul className="mt-4 divide-y divide-border">
                  {variants.map((v) => (
                    <li key={v.id}>
                      <label className="flex cursor-pointer items-center gap-4 py-3">
                        <Checkbox checked={selected.includes(v.id)} onCheckedChange={(c) => setSelected((s) => (c ? [...s, v.id] : s.filter((x) => x !== v.id)))} />
                        <div className="flex-1">
                          <p className="text-sm font-medium">{v.service} — {v.name}</p>
                          <p className="text-xs text-muted-foreground">{v.category} · {v.duration_minutes} min</p>
                        </div>
                        <span className="text-sm text-gold">{inr(v.price)}</span>
                      </label>
                    </li>
                  ))}
                </ul>
                <div className="mt-6 flex justify-between">
                  <Button variant="ghost" onClick={() => setStep(0)}>Back</Button>
                  <Button disabled={!selected.length} onClick={() => setStep(2)}>Choose a time</Button>
                </div>
              </div>
            )}

            {step === 2 && (
              <div>
                <h2 className="font-display text-2xl">Pick a time</h2>
                <div className="mt-4 flex gap-2 overflow-x-auto pb-2">
                  {Array.from({ length: 14 }).map((_, i) => {
                    const d = addDays(todayISO(), i);
                    const dt = new Date(d + "T00:00:00");
                    return (
                      <button key={d} onClick={() => { setDate(d); setSlot(null); }} className={`min-w-16 rounded-md border px-3 py-2 text-center ${d === date ? "border-primary bg-primary text-primary-foreground" : "bg-card"}`}>
                        <p className="text-[10px] uppercase">{dt.toLocaleDateString("en-IN", { weekday: "short" })}</p>
                        <p className="font-display text-xl">{dt.getDate()}</p>
                      </button>
                    );
                  })}
                </div>
                <div className="mt-5">
                  {avail.isFetching && <div className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" /> Checking availability…</div>}
                  {avail.isError && <p className="text-sm text-destructive">Couldn't load availability. Please try again.</p>}
                  {!avail.isFetching && avail.data?.message && <p className="rounded-md bg-muted p-4 text-sm text-muted-foreground">{avail.data.message}</p>}
                  {!avail.isFetching && (
                    <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
                      {(avail.data?.slots ?? []).map((s: any) => (
                        <button key={s.starts_at} onClick={() => setSlot(s)} className={`rounded-md border px-2 py-2 text-sm ${slot?.starts_at === s.starts_at ? "border-primary bg-primary text-primary-foreground" : "bg-card hover:border-gold"}`}>
                          {timeAt(s.starts_at, branch?.timezone)}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
                <div className="mt-6 flex justify-between">
                  <Button variant="ghost" onClick={() => setStep(1)}>Back</Button>
                  <Button disabled={!slot} onClick={() => setStep(3)}>Continue</Button>
                </div>
              </div>
            )}

            {step === 3 && (
              <form onSubmit={(e) => { e.preventDefault(); holdM.mutate(); }} className="space-y-4">
                <h2 className="font-display text-2xl">Your details</h2>
                {!user && <p className="text-sm text-muted-foreground">Have an account? <Link to="/auth" search={{ next: "/book" }} className="text-gold underline">Sign in</Link> to see this booking later.</p>}
                <div className="grid gap-4 sm:grid-cols-2">
                  <div><Label>Full name</Label><Input required minLength={2} value={details.fullName} onChange={(e) => setDetails({ ...details, fullName: e.target.value })} className="mt-1.5" /></div>
                  <div><Label>Mobile number</Label><Input required minLength={6} type="tel" value={details.phone} onChange={(e) => setDetails({ ...details, phone: e.target.value })} className="mt-1.5" /></div>
                </div>
                <div><Label>Email (optional)</Label><Input type="email" value={details.email} onChange={(e) => setDetails({ ...details, email: e.target.value })} className="mt-1.5" /></div>
                <div><Label>Note for your stylist (optional)</Label><Textarea maxLength={500} value={details.note} onChange={(e) => setDetails({ ...details, note: e.target.value })} className="mt-1.5" /></div>
                <label className="flex items-center gap-2 text-sm text-muted-foreground"><Checkbox checked={details.marketing} onCheckedChange={(c) => setDetails({ ...details, marketing: !!c })} />Send me offers and reminders</label>
                <div className="flex justify-between pt-2">
                  <Button type="button" variant="ghost" onClick={() => setStep(2)}>Back</Button>
                  <Button type="submit" disabled={holdM.isPending}>{holdM.isPending ? "Holding your slot…" : "Hold this slot"}</Button>
                </div>
              </form>
            )}

            {step === 4 && appt && (
              <div>
                {appt.status === "held" && (
                  <>
                    <h2 className="font-display text-2xl">Your slot is on hold</h2>
                    <p className="mt-2 flex items-center gap-2 text-sm text-muted-foreground"><Clock className="h-4 w-4 text-gold" />
                      {remaining > 0 ? `Confirm within ${Math.floor(remaining / 60)}:${String(remaining % 60).padStart(2, "0")}` : "This hold has expired."}
                    </p>
                    <Button className="mt-6" disabled={remaining <= 0 || confirmM.isPending} onClick={() => confirmM.mutate()}>{confirmM.isPending ? "Confirming…" : "Confirm booking"}</Button>
                    {remaining <= 0 && <Button variant="outline" className="ml-2 mt-6" onClick={() => { setAppt(null); setSlot(null); setStep(2); }}>Choose another time</Button>}
                  </>
                )}
                {appt.status === "confirmed" && (
                  <div className="text-center">
                    <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-success text-success-foreground"><Check className="h-6 w-6" /></div>
                    <h2 className="mt-4 font-display text-3xl">Booking confirmed</h2>
                    <p className="mt-1 text-sm text-muted-foreground">Reference <span className="font-medium text-foreground">{appt.reference}</span></p>
                    <p className="mt-4 text-sm">{dateTimeAt(appt.starts_at, branch?.timezone)} · {appt.branch}</p>
                    <p className="mt-1 text-xs text-muted-foreground">Payment is taken at the studio. No online payment has been made.</p>
                    <div className="mt-6 flex justify-center gap-2">
                      {user ? <Button asChild><Link to="/account">View in my account</Link></Button> : <Button asChild variant="outline"><Link to="/auth">Create an account</Link></Button>}
                      <Button asChild variant="ghost"><Link to="/">Home</Link></Button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          <aside className="surface h-fit p-5">
            <p className="eyebrow">Summary</p>
            <p className="mt-3 font-display text-xl">{branch?.name ?? "Choose a studio"}</p>
            <ul className="mt-4 space-y-2 text-sm">
              {chosen.map((v) => (<li key={v.id} className="flex justify-between gap-3"><span className="text-muted-foreground">{v.service} — {v.name}</span><span>{inr(v.price)}</span></li>))}
            </ul>
            {slot && <p className="mt-4 text-sm">{dateTimeAt(slot.starts_at, branch?.timezone)}<br /><span className="text-xs text-muted-foreground">with {slot.staff_name}</span></p>}
            <div className="mt-4 flex justify-between border-t border-border pt-4 text-sm"><span>{minutes} min</span><span className="font-medium">{inr(total)}</span></div>
            <p className="mt-2 text-xs text-muted-foreground">Estimated; final bill at the studio may include taxes.</p>
          </aside>
        </div>
      </section>
    </SiteShell>
  );
}
