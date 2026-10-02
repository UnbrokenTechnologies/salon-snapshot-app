import { createFileRoute, Link } from "@tanstack/react-router";
import { SiteShell } from "@/components/site/site-chrome";
import { Button } from "@/components/ui/button";
import hero from "@/assets/hero-salon.jpg";

export const Route = createFileRoute("/about")({
  head: () => ({
    meta: [
      { title: "About — Aurelia Unisex Salon" },
      { name: "description", content: "The studio, the team and the way we work at Aurelia Unisex Salon." },
      { property: "og:title", content: "About Aurelia Unisex Salon" },
      { property: "og:description", content: "A calm, considered unisex salon in Mumbai." },
    ],
  }),
  component: About,
});

function About() {
  return (
    <SiteShell>
      <section className="mx-auto grid max-w-6xl gap-12 px-5 py-16 lg:grid-cols-2">
        <div>
          <p className="eyebrow">Our studio</p>
          <h1 className="mt-3 font-display text-5xl">Calm rooms, careful hands</h1>
          <div className="mt-6 space-y-4 text-muted-foreground">
            <p>Aurelia is a unisex salon for people who want good work without the rush. Every stylist is trained on the specific services they offer, and every booking includes time to do it properly.</p>
            <p>We keep one record across both studios, so your preferences, history and memberships go wherever you book.</p>
          </div>
          <Button asChild className="mt-8"><Link to="/book">Book a visit</Link></Button>
        </div>
        <img src={hero} alt="Aurelia studio" className="aspect-[4/3] w-full rounded-lg object-cover" loading="lazy" />
      </section>
    </SiteShell>
  );
}
