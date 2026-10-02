import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useMemo, useState } from "react";
import { Clock } from "lucide-react";
import { getCatalogue } from "@/lib/salon.functions";
import { SiteShell } from "@/components/site/site-chrome";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { inr } from "@/lib/format";

export const Route = createFileRoute("/services")({
  head: () => ({
    meta: [
      { title: "Services & Prices — Aurelia Unisex Salon" },
      { name: "description", content: "Full menu of hair, colour, skin and grooming services with prices and durations." },
      { property: "og:title", content: "Services & Prices — Aurelia Unisex Salon" },
      { property: "og:description", content: "Hair, colour, skin and grooming services with transparent pricing." },
    ],
  }),
  component: ServicesPage,
});

function ServicesPage() {
  const fetchCatalogue = useServerFn(getCatalogue);
  const { data, isPending, isError } = useQuery({ queryKey: ["catalogue"], queryFn: () => fetchCatalogue() });
  const [branchId, setBranchId] = useState<string | null>(null);
  const [category, setCategory] = useState<string>("all");
  const [audience, setAudience] = useState<string>("all");
  const [q, setQ] = useState("");

  const branch = branchId ?? data?.branches?.[0]?.id;
  const services = useMemo(() => {
    return (data?.services ?? [])
      .filter((s: any) => category === "all" || s.category_id === category)
      .filter((s: any) => audience === "all" || s.audience === audience || s.audience === "unisex")
      .filter((s: any) => !q || s.name.toLowerCase().includes(q.toLowerCase()))
      .map((s: any) => ({ ...s, variants: s.variants.filter((v: any) => v.branch_id === branch) }))
      .filter((s: any) => s.variants.length > 0);
  }, [data, category, audience, q, branch]);

  return (
    <SiteShell>
      <section className="mx-auto max-w-6xl px-5 pt-16">
        <p className="eyebrow">The menu</p>
        <h1 className="mt-3 font-display text-5xl">Services & prices</h1>
        <p className="mt-4 max-w-xl text-muted-foreground">Prices and durations shown are for the selected studio and include preparation time.</p>

        <div className="mt-10 flex flex-wrap items-center gap-3">
          {(data?.branches ?? []).map((b: any) => (
            <Button key={b.id} size="sm" variant={b.id === branch ? "default" : "outline"} onClick={() => setBranchId(b.id)}>{b.name}</Button>
          ))}
          <div className="mx-2 hidden h-6 w-px bg-border sm:block" />
          {["all", "women", "men", "unisex"].map((a) => (
            <Button key={a} size="sm" variant={audience === a ? "secondary" : "ghost"} onClick={() => setAudience(a)} className="capitalize">{a}</Button>
          ))}
          <Input placeholder="Search services" value={q} onChange={(e) => setQ(e.target.value)} className="ml-auto w-full bg-card sm:w-60" />
        </div>

        <div className="mt-5 flex flex-wrap gap-2">
          <button onClick={() => setCategory("all")} className={`rounded-full border px-3 py-1 text-xs ${category === "all" ? "border-primary bg-primary text-primary-foreground" : "bg-card text-muted-foreground"}`}>All</button>
          {(data?.categories ?? []).map((c: any) => (
            <button key={c.id} onClick={() => setCategory(c.id)} className={`rounded-full border px-3 py-1 text-xs ${category === c.id ? "border-primary bg-primary text-primary-foreground" : "bg-card text-muted-foreground"}`}>{c.name}</button>
          ))}
        </div>
      </section>

      <section className="mx-auto mt-10 max-w-6xl space-y-4 px-5">
        {isPending && Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-32 w-full" />)}
        {isError && <p className="text-sm text-destructive">We couldn't load the menu. Please refresh.</p>}
        {!isPending && services.length === 0 && <p className="surface p-10 text-center text-sm text-muted-foreground">No services match these filters.</p>}
        {services.map((s: any) => (
          <article key={s.id} className="surface grid gap-5 p-6 md:grid-cols-[1fr_1.3fr]">
            <div>
              <p className="eyebrow">{s.category}</p>
              <h2 className="mt-2 font-display text-2xl">{s.name}</h2>
              <p className="mt-2 text-sm text-muted-foreground">{s.description}</p>
            </div>
            <ul className="divide-y divide-border">
              {s.variants.map((v: any) => (
                <li key={v.id} className="flex items-center justify-between gap-4 py-3">
                  <div>
                    <p className="text-sm font-medium">{v.name}</p>
                    <p className="mt-0.5 flex items-center gap-1 text-xs text-muted-foreground"><Clock className="h-3 w-3" /> {v.duration_minutes} min</p>
                  </div>
                  <div className="flex items-center gap-4">
                    <span className="text-sm text-gold">{inr(v.price)}</span>
                    {v.online_bookable ? (
                      <Button asChild size="sm" variant="outline"><Link to="/book" search={{ variant: v.id, branch: v.branch_id }}>Book</Link></Button>
                    ) : (
                      <span className="text-xs text-muted-foreground">Call to book</span>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          </article>
        ))}
      </section>
    </SiteShell>
  );
}
