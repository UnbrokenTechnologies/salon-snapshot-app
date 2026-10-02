import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { MapPin, Phone } from "lucide-react";
import { getCatalogue } from "@/lib/salon.functions";
import { SiteShell } from "@/components/site/site-chrome";

export const Route = createFileRoute("/contact")({
  head: () => ({
    meta: [
      { title: "Contact & Locations — Aurelia Unisex Salon" },
      { name: "description", content: "Addresses, phone numbers and opening hours for Aurelia studios in Mumbai." },
      { property: "og:title", content: "Contact Aurelia Unisex Salon" },
      { property: "og:description", content: "Find our Bandra and Powai studios." },
    ],
  }),
  component: Contact,
});

const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function Contact() {
  const fetchCatalogue = useServerFn(getCatalogue);
  const { data } = useQuery({ queryKey: ["catalogue"], queryFn: () => fetchCatalogue() });
  return (
    <SiteShell>
      <section className="mx-auto max-w-6xl px-5 pt-16">
        <p className="eyebrow">Visit us</p>
        <h1 className="mt-3 font-display text-5xl">Studios & hours</h1>
        <div className="mt-12 grid gap-6 md:grid-cols-2">
          {(data?.branches ?? []).map((b: any) => (
            <article key={b.id} className="surface p-7">
              <h2 className="font-display text-3xl">{b.name}</h2>
              <p className="mt-4 flex gap-2 text-sm text-muted-foreground"><MapPin className="h-4 w-4 text-gold" />{[b.address?.line1, b.address?.city].filter(Boolean).join(", ") || "Mumbai"}</p>
              {b.phone && <p className="mt-2 flex gap-2 text-sm text-muted-foreground"><Phone className="h-4 w-4 text-gold" />{b.phone}</p>}
              <ul className="mt-6 grid grid-cols-2 gap-x-6 gap-y-1.5 text-sm">
                {(b.hours ?? []).map((h: any) => (
                  <li key={h.weekday} className="flex justify-between"><span className="text-muted-foreground">{DAYS[h.weekday]}</span><span>{h.opens_at.slice(0, 5)}–{h.closes_at.slice(0, 5)}</span></li>
                ))}
              </ul>
            </article>
          ))}
        </div>
        <p className="mt-8 text-xs text-muted-foreground">Contact details shown are demo placeholders.</p>
      </section>
    </SiteShell>
  );
}
