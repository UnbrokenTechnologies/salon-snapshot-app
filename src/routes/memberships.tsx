import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Check } from "lucide-react";
import { getCatalogue } from "@/lib/salon.functions";
import { SiteShell } from "@/components/site/site-chrome";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { inr } from "@/lib/format";

export const Route = createFileRoute("/memberships")({
  head: () => ({
    meta: [
      { title: "Memberships & Packages — Aurelia Unisex Salon" },
      { name: "description", content: "Save on regular visits with Aurelia memberships and service packages." },
      { property: "og:title", content: "Memberships & Packages — Aurelia" },
      { property: "og:description", content: "Memberships and prepaid packages for regular guests." },
    ],
  }),
  component: MembershipsPage,
});

function MembershipsPage() {
  const fetchCatalogue = useServerFn(getCatalogue);
  const { data, isPending } = useQuery({ queryKey: ["catalogue"], queryFn: () => fetchCatalogue() });
  return (
    <SiteShell>
      <section className="mx-auto max-w-6xl px-5 pt-16">
        <p className="eyebrow">For regulars</p>
        <h1 className="mt-3 font-display text-5xl">Memberships & packages</h1>
        <p className="mt-4 max-w-xl text-muted-foreground">Purchased at the front desk. Benefits are applied to your invoice automatically and tracked in your account.</p>
        <div className="mt-12 grid gap-6 md:grid-cols-3">
          {isPending && Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-80" />)}
          {(data?.plans ?? []).map((p: any, i: number) => (
            <article key={p.id} className={`surface flex flex-col p-7 ${i === 1 ? "border-gold shadow-[var(--shadow-lift)]" : ""}`}>
              <p className="eyebrow capitalize">{p.kind}</p>
              <h2 className="mt-2 font-display text-3xl">{p.name}</h2>
              <p className="mt-4 font-display text-4xl">{inr(p.price)}</p>
              <p className="text-xs text-muted-foreground">Valid {p.validity_days} days</p>
              <ul className="mt-6 space-y-2 text-sm">
                {Number(p.discount_percent) > 0 && <li className="flex gap-2"><Check className="h-4 w-4 text-gold" />{p.discount_percent}% off services</li>}
                {(p.services ?? []).map((s: any) => (
                  <li key={s.service} className="flex gap-2"><Check className="h-4 w-4 text-gold" />{s.included_sessions} × {s.service}</li>
                ))}
              </ul>
              <Button asChild variant={i === 1 ? "default" : "outline"} className="mt-auto pt-0">
                <Link to="/contact" className="mt-8">Ask at the desk</Link>
              </Button>
            </article>
          ))}
        </div>
      </section>
    </SiteShell>
  );
}
