import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ArrowRight, Clock, MapPin, Sparkles, Star } from "lucide-react";
import { getCatalogue } from "@/lib/salon.functions";
import { SiteShell } from "@/components/site/site-chrome";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { inr } from "@/lib/format";
import hero from "@/assets/hero-salon.jpg";
import detail from "@/assets/detail-products.jpg";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Aurelia Unisex Salon — Hair, Colour, Skin & Grooming in Mumbai" },
      {
        name: "description",
        content:
          "Book hair, colour, skin and grooming appointments at Aurelia Unisex Salon in Bandra and Powai, Mumbai.",
      },
      { property: "og:title", content: "Aurelia Unisex Salon" },
      {
        property: "og:description",
        content: "Considered haircare, colour, skin and grooming. Book online in under a minute.",
      },
    ],
  }),
  component: Home,
});

function Home() {
  const fetchCatalogue = useServerFn(getCatalogue);
  const { data, isPending } = useQuery({
    queryKey: ["catalogue"],
    queryFn: () => fetchCatalogue(),
  });

  const services = (data?.services ?? []).slice(0, 6);
  const reviews = (data?.reviews ?? []).slice(0, 3);

  return (
    <SiteShell>
      <section className="relative overflow-hidden">
        <div className="mx-auto grid max-w-6xl items-center gap-12 px-5 py-16 lg:grid-cols-[1.05fr_1fr] lg:py-24">
          <div>
            <p className="eyebrow">Bandra · Powai · Mumbai</p>
            <h1 className="mt-5 font-display text-5xl leading-[1.05] sm:text-6xl lg:text-7xl">
              A unisex salon built around
              <span className="text-gold"> how you want to look</span>
            </h1>
            <p className="mt-6 max-w-lg text-base leading-relaxed text-muted-foreground">
              Hair, colour, skin and grooming by a team that plans every appointment around your
              time. Choose your services, pick a slot, and we hold it for you.
            </p>
            <div className="mt-9 flex flex-wrap gap-3">
              <Button asChild size="lg">
                <Link to="/book">
                  Book an appointment <ArrowRight className="ml-1 h-4 w-4" />
                </Link>
              </Button>
              <Button asChild size="lg" variant="outline">
                <Link to="/services">Browse the menu</Link>
              </Button>
            </div>
            <div className="mt-12 grid max-w-md grid-cols-3 gap-6 border-t border-border pt-7">
              {[
                { value: "2", label: "Mumbai studios" },
                { value: "25+", label: "Signature services" },
                { value: "7 days", label: "Open every week" },
              ].map((stat) => (
                <div key={stat.label}>
                  <p className="font-display text-3xl">{stat.value}</p>
                  <p className="mt-1 text-xs text-muted-foreground">{stat.label}</p>
                </div>
              ))}
            </div>
          </div>
          <div className="relative">
            <img
              src={hero}
              alt="Interior of Aurelia Unisex Salon with forest green walls and brass fixtures"
              className="aspect-[4/3] w-full rounded-lg object-cover shadow-[var(--shadow-lift)]"
              loading="eager"
            />
            <div className="surface absolute -bottom-6 left-6 hidden items-center gap-3 px-5 py-4 sm:flex">
              <Clock className="h-4 w-4 text-gold" />
              <div>
                <p className="text-sm font-medium">Slots held for 15 minutes</p>
                <p className="text-xs text-muted-foreground">Confirm before the hold expires</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-5 py-16">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="eyebrow">The menu</p>
            <h2 className="mt-3 font-display text-4xl">Services people come back for</h2>
          </div>
          <Button asChild variant="ghost">
            <Link to="/services">
              All services <ArrowRight className="ml-1 h-4 w-4" />
            </Link>
          </Button>
        </div>

        <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {isPending
            ? Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-40 w-full" />)
            : services.map((service: any) => {
                const from = Math.min(
                  ...(service.variants ?? []).map((v: any) => Number(v.price) || 0),
                );
                return (
                  <article key={service.id} className="surface flex flex-col gap-3 p-6">
                    <p className="eyebrow">{service.category}</p>
                    <h3 className="font-display text-2xl">{service.name}</h3>
                    <p className="line-clamp-2 text-sm text-muted-foreground">
                      {service.description}
                    </p>
                    <p className="mt-auto pt-3 text-sm">
                      {Number.isFinite(from) ? (
                        <>
                          From <span className="font-medium text-gold">{inr(from)}</span>
                        </>
                      ) : (
                        "Price on request"
                      )}
                    </p>
                  </article>
                );
              })}
        </div>
      </section>

      <section className="bg-primary text-primary-foreground">
        <div className="mx-auto grid max-w-6xl items-center gap-12 px-5 py-20 lg:grid-cols-2">
          <img
            src={detail}
            alt="Salon products arranged on marble"
            className="aspect-[5/6] w-full rounded-lg object-cover lg:max-w-md"
            loading="lazy"
          />
          <div>
            <p className="eyebrow">Why Aurelia</p>
            <h2 className="mt-3 font-display text-4xl text-primary-foreground">
              Unhurried appointments, honest pricing
            </h2>
            <div className="mt-8 space-y-6">
              {[
                {
                  icon: Sparkles,
                  title: "Stylist matched to the service",
                  body: "We only offer slots where a qualified stylist is genuinely free for the full duration.",
                },
                {
                  icon: Clock,
                  title: "Buffers built in",
                  body: "Every booking includes clean-up time, so appointments start when they say they will.",
                },
                {
                  icon: MapPin,
                  title: "Two studios, one record",
                  body: "Your history, memberships and invoices follow you across both locations.",
                },
              ].map((item) => (
                <div key={item.title} className="flex gap-4">
                  <item.icon className="mt-0.5 h-5 w-5 shrink-0 text-gold" strokeWidth={1.5} />
                  <div>
                    <p className="font-medium">{item.title}</p>
                    <p className="mt-1 text-sm text-primary-foreground/70">{item.body}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {reviews.length > 0 && (
        <section className="mx-auto max-w-6xl px-5 py-20">
          <p className="eyebrow">Guest notes</p>
          <h2 className="mt-3 font-display text-4xl">What guests say</h2>
          <div className="mt-10 grid gap-5 md:grid-cols-3">
            {reviews.map((review: any, i: number) => (
              <figure key={i} className="surface p-6">
                <div className="flex gap-0.5">
                  {Array.from({ length: review.rating }).map((_, s) => (
                    <Star key={s} className="h-3.5 w-3.5 fill-gold text-gold" />
                  ))}
                </div>
                <blockquote className="mt-4 text-sm leading-relaxed text-muted-foreground">
                  "{review.comment}"
                </blockquote>
                <figcaption className="mt-4 text-xs text-muted-foreground">
                  {review.customer} · {review.branch}
                </figcaption>
              </figure>
            ))}
          </div>
        </section>
      )}

      <section className="mx-auto max-w-6xl px-5 pb-8">
        <div className="surface flex flex-col items-center gap-5 px-6 py-14 text-center">
          <p className="eyebrow">Ready when you are</p>
          <h2 className="font-display text-4xl">Find a time that suits you</h2>
          <p className="max-w-md text-sm text-muted-foreground">
            Pick your services and see real availability for the next two weeks.
          </p>
          <Button asChild size="lg">
            <Link to="/book">Start booking</Link>
          </Button>
        </div>
      </section>
    </SiteShell>
  );
}
