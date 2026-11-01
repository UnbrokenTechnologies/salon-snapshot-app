import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { getMyAccount, cancelMyAppointment, saveMyProfile } from "@/lib/salon.functions";
import { supabase } from "@/integrations/supabase/client";
import { SiteShell } from "@/components/site/site-chrome";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { dateTimeAt, dayAt, friendlyError, inr, statusLabel } from "@/lib/format";

export const Route = createFileRoute("/_authenticated/account")({
  head: () => ({ meta: [{ title: "My account — Aurelia Unisex Salon" }, { name: "description", content: "Your appointments, invoices, memberships and loyalty." }, { property: "og:title", content: "My account — Aurelia" }, { property: "og:description", content: "Your Aurelia account." }] }),
  component: Account,
});

function Account() {
  const fetchAccount = useServerFn(getMyAccount);
  const cancel = useServerFn(cancelMyAppointment);
  const save = useServerFn(saveMyProfile);
  const qc = useQueryClient();
  const navigate = useNavigate();
  const { data, isPending, isError } = useQuery({ queryKey: ["my-account"], queryFn: () => fetchAccount() });

  const cancelM = useMutation({
    mutationFn: (id: string) => cancel({ data: { appointmentId: id } }),
    onSuccess: () => { toast.success("Appointment cancelled"); qc.invalidateQueries({ queryKey: ["my-account"] }); },
    onError: (e) => toast.error(friendlyError(e)),
  });
  const saveM = useMutation({
    mutationFn: (v: any) => save({ data: v }),
    onSuccess: () => { toast.success("Profile saved"); qc.invalidateQueries({ queryKey: ["my-account"] }); },
    onError: (e) => toast.error(friendlyError(e)),
  });

  async function signOut() {
    await qc.cancelQueries(); qc.clear(); await supabase.auth.signOut(); navigate({ to: "/auth", replace: true });
  }

  const c = data?.customer;
  const upcoming = (data?.appointments ?? []).filter((a: any) => ["held", "confirmed", "checked_in", "in_progress"].includes(a.status));
  const past = (data?.appointments ?? []).filter((a: any) => !upcoming.includes(a));

  return (
    <SiteShell>
      <section className="mx-auto max-w-5xl px-5 py-12">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div><p className="eyebrow">My account</p><h1 className="mt-3 font-display text-5xl">{c ? `Hello, ${c.full_name.split(" ")[0]}` : "Welcome"}</h1></div>
          <div className="flex gap-2"><Button asChild><Link to="/book">New booking</Link></Button><Button variant="ghost" onClick={signOut}>Sign out</Button></div>
        </div>
        {isPending && <Skeleton className="mt-8 h-64" />}
        {isError && <p className="mt-8 text-sm text-destructive">We couldn't load your account.</p>}
        {data && (
          <>
            <div className="mt-8 grid gap-4 sm:grid-cols-3">
              <Stat label="Upcoming" value={upcoming.length} />
              <Stat label="Loyalty points" value={data.loyalty_points ?? 0} />
              <Stat label="Active plans" value={(data.plans ?? []).filter((p: any) => p.status === "active").length} />
            </div>
            <Tabs defaultValue="appointments" className="mt-8">
              <TabsList><TabsTrigger value="appointments">Appointments</TabsTrigger><TabsTrigger value="invoices">Invoices</TabsTrigger><TabsTrigger value="plans">Plans</TabsTrigger><TabsTrigger value="profile">Profile</TabsTrigger></TabsList>
              <TabsContent value="appointments" className="mt-4 space-y-3">
                {!c && <Empty text="No bookings linked to this account yet." />}
                {[...upcoming, ...past].map((a: any) => (
                  <div key={a.id} className="surface flex flex-wrap items-center justify-between gap-4 p-5">
                    <div>
                      <p className="text-sm font-medium">{a.items.map((i: any) => i.service_name).join(", ")}</p>
                      <p className="mt-1 text-xs text-muted-foreground">{dateTimeAt(a.starts_at)} · {a.branch} · {a.reference}</p>
                    </div>
                    <div className="flex items-center gap-3">
                      <Badge variant={a.status === "confirmed" ? "default" : "secondary"}>{statusLabel(a.status)}</Badge>
                      {["held", "confirmed"].includes(a.status) && <Button size="sm" variant="outline" disabled={cancelM.isPending} onClick={() => confirm("Cancel this appointment?") && cancelM.mutate(a.id)}>Cancel</Button>}
                    </div>
                  </div>
                ))}
              </TabsContent>
              <TabsContent value="invoices" className="mt-4 space-y-3">
                {(data.invoices ?? []).length === 0 && <Empty text="No invoices yet." />}
                {(data.invoices ?? []).map((i: any) => (
                  <div key={i.id} className="surface flex justify-between p-5 text-sm"><div><p className="font-medium">{i.number}</p><p className="text-xs text-muted-foreground">{dayAt(i.issued_at)} · {i.branch}</p></div><div className="text-right"><p>{inr(i.total)}</p><p className="text-xs text-muted-foreground">Paid {inr(i.paid)}</p></div></div>
                ))}
              </TabsContent>
              <TabsContent value="plans" className="mt-4 space-y-3">
                {(data.plans ?? []).length === 0 && (
                  <Empty text="No memberships or packages.">
                    <Button asChild size="sm" variant="outline"><Link to="/memberships">Browse memberships & packages</Link></Button>
                  </Empty>
                )}
                {(data.plans ?? []).map((p: any) => (
                  <div key={p.id} className="surface flex justify-between p-5 text-sm"><div><p className="font-medium">{p.name}</p><p className="text-xs text-muted-foreground">Expires {dayAt(p.expires_on)}</p></div><Badge variant="secondary">{statusLabel(p.status)}</Badge></div>
                ))}
              </TabsContent>
              <TabsContent value="profile" className="mt-4">
                <form className="surface grid gap-4 p-6 sm:grid-cols-2" onSubmit={(e) => { e.preventDefault(); const f = new FormData(e.currentTarget); saveM.mutate({ fullName: f.get("fullName"), phone: f.get("phone"), email: f.get("email") ?? "", marketing: f.get("marketing") === "on" }); }}>
                  <div><Label>Full name</Label><Input name="fullName" defaultValue={c?.full_name ?? ""} required className="mt-1.5" /></div>
                  <div><Label>Mobile</Label><Input name="phone" defaultValue={c?.phone ?? ""} required className="mt-1.5" /></div>
                  <div><Label>Email</Label><Input name="email" type="email" defaultValue={c?.email ?? ""} className="mt-1.5" /></div>
                  <label className="flex items-center gap-2 self-end text-sm text-muted-foreground"><input type="checkbox" name="marketing" defaultChecked={!!c?.marketing_consent} /> Offers & reminders</label>
                  <Button type="submit" disabled={saveM.isPending} className="sm:col-span-2 sm:w-fit">Save profile</Button>
                </form>
              </TabsContent>
            </Tabs>
          </>
        )}
      </section>
    </SiteShell>
  );
}

function Stat({ label, value }: { label: string; value: number | string }) {
  return <div className="surface p-5"><p className="text-xs text-muted-foreground">{label}</p><p className="mt-1 font-display text-3xl">{value}</p></div>;
}
function Empty({ text, children }: { text: string; children?: React.ReactNode }) {
  return (
    <div className="surface flex flex-col items-center gap-3 p-8 text-center">
      <p className="text-sm text-muted-foreground">{text}</p>
      {children}
    </div>
  );
}
