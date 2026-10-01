import { Link } from "@tanstack/react-router";
import { Menu, Scissors } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import { useAuth } from "@/hooks/useAuth";

const NAV = [
  { to: "/", label: "Home" },
  { to: "/services", label: "Services" },
  { to: "/memberships", label: "Memberships" },
  { to: "/about", label: "About" },
  { to: "/contact", label: "Contact" },
] as const;

export function SiteHeader() {
  const [open, setOpen] = useState(false);
  const { isAuthenticated } = useAuth();

  return (
    <header className="sticky top-0 z-40 border-b border-border/70 bg-background/85 backdrop-blur">
      <div className="mx-auto flex h-18 max-w-6xl items-center justify-between gap-6 px-5 py-4">
        <Link to="/" className="flex items-center gap-2.5">
          <Scissors className="h-5 w-5 text-gold" strokeWidth={1.5} />
          <span className="font-display text-xl tracking-tight">Aurelia</span>
          <span className="eyebrow hidden sm:inline">Unisex Salon</span>
        </Link>

        <nav className="hidden items-center gap-7 md:flex">
          {NAV.map((item) => (
            <Link
              key={item.to}
              to={item.to}
              className="text-sm text-muted-foreground transition-colors hover:text-foreground"
              activeProps={{ className: "text-foreground" }}
              activeOptions={{ exact: item.to === "/" }}
            >
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="hidden items-center gap-2 md:flex">
          <Button asChild variant="ghost" size="sm">
            <Link to={isAuthenticated ? "/account" : "/auth"}>
              {isAuthenticated ? "My account" : "Sign in"}
            </Link>
          </Button>
          <Button asChild size="sm">
            <Link to="/book">Book now</Link>
          </Button>
        </div>

        <Sheet open={open} onOpenChange={setOpen}>
          <SheetTrigger asChild className="md:hidden">
            <Button variant="ghost" size="icon" aria-label="Open menu">
              <Menu className="h-5 w-5" />
            </Button>
          </SheetTrigger>
          <SheetContent side="right" className="w-72">
            <div className="mt-10 flex flex-col gap-1">
              {NAV.map((item) => (
                <Link
                  key={item.to}
                  to={item.to}
                  onClick={() => setOpen(false)}
                  className="rounded-md px-3 py-2.5 text-sm text-muted-foreground hover:bg-muted hover:text-foreground"
                >
                  {item.label}
                </Link>
              ))}
              <Link
                to={isAuthenticated ? "/account" : "/auth"}
                onClick={() => setOpen(false)}
                className="rounded-md px-3 py-2.5 text-sm text-muted-foreground hover:bg-muted hover:text-foreground"
              >
                {isAuthenticated ? "My account" : "Sign in"}
              </Link>
              <Button asChild className="mt-4">
                <Link to="/book" onClick={() => setOpen(false)}>
                  Book now
                </Link>
              </Button>
            </div>
          </SheetContent>
        </Sheet>
      </div>
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="mt-24 border-t border-border bg-primary text-primary-foreground">
      <div className="mx-auto grid max-w-6xl gap-10 px-5 py-14 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <div className="flex items-center gap-2">
            <Scissors className="h-5 w-5 text-gold" strokeWidth={1.5} />
            <span className="font-display text-xl">Aurelia</span>
          </div>
          <p className="mt-3 max-w-xs text-sm text-primary-foreground/70">
            A unisex salon for considered haircare, colour, skin and grooming.
          </p>
        </div>
        <div>
          <p className="eyebrow">Visit</p>
          <p className="mt-3 text-sm text-primary-foreground/75">
            Bandra West, Mumbai
            <br />
            Powai, Mumbai
          </p>
        </div>
        <div>
          <p className="eyebrow">Hours</p>
          <p className="mt-3 text-sm text-primary-foreground/75">
            Mon – Sat · 10:00 – 20:00
            <br />
            Sunday · 10:00 – 18:00
          </p>
        </div>
        <div>
          <p className="eyebrow">Explore</p>
          <div className="mt-3 flex flex-col gap-2 text-sm text-primary-foreground/75">
            <Link to="/services" className="hover:text-gold">
              Services
            </Link>
            <Link to="/memberships" className="hover:text-gold">
              Memberships
            </Link>
            <Link to="/book" className="hover:text-gold">
              Book an appointment
            </Link>
            <Link to="/manage" className="hover:text-gold">
              Team login
            </Link>
          </div>
        </div>
      </div>
      <div className="border-t border-primary-foreground/10 px-5 py-5 text-center text-xs text-primary-foreground/50">
        © {new Date().getFullYear()} Aurelia Unisex Salon. Demo content — replace branding and
        contact details before going live.
      </div>
    </footer>
  );
}

export function SiteShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader />
      <main className="flex-1">{children}</main>
      <SiteFooter />
    </div>
  );
}
