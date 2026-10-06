import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { z } from "zod";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable/index";
import { SiteShell } from "@/components/site/site-chrome";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

const search = z.object({ next: z.string().optional() });

export const Route = createFileRoute("/auth")({
  validateSearch: search,
  head: () => ({
    meta: [
      { title: "Sign in — Aurelia Unisex Salon" },
      { name: "description", content: "Sign in to manage your Aurelia appointments, invoices and memberships." },
      { property: "og:title", content: "Sign in — Aurelia" },
      { property: "og:description", content: "Access your Aurelia account." },
    ],
  }),
  component: AuthPage,
});

function safeNext(next?: string) {
  return next && next.startsWith("/") && !next.startsWith("//") ? next : "/account";
}

function AuthPage() {
  const { next } = Route.useSearch();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);

  async function signIn(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setBusy(true);
    const { error } = await supabase.auth.signInWithPassword({ email: String(f.get("email")), password: String(f.get("password")) });
    setBusy(false);
    if (error) { toast.error(error.message); return; }
    navigate({ to: safeNext(next), replace: true });
  }

  async function signUp(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setBusy(true);
    const { error } = await supabase.auth.signUp({
      email: String(f.get("email")),
      password: String(f.get("password")),
      options: { emailRedirectTo: window.location.origin + safeNext(next), data: { full_name: String(f.get("name")) } },
    });
    setBusy(false);
    if (error) { toast.error(error.message); return; }
    setSent(true);
  }

  async function google() {
    sessionStorage.setItem("auth_next", safeNext(next));
    const result = await lovable.auth.signInWithOAuth("google", { redirect_uri: window.location.origin });
    if (result.error) { toast.error("Google sign-in failed. Please try again."); return; }
    if (result.redirected) return;
    navigate({ to: safeNext(next), replace: true });
  }

  return (
    <SiteShell>
      <section className="mx-auto max-w-md px-5 py-16">
        <p className="eyebrow text-center">Welcome</p>
        <h1 className="mt-3 text-center font-display text-4xl">Your Aurelia account</h1>
        <div className="surface mt-8 p-6">
          {sent ? (
            <div className="py-6 text-center">
              <h2 className="font-display text-2xl">Check your email</h2>
              <p className="mt-2 text-sm text-muted-foreground">Click the confirmation link we sent to finish creating your account.</p>
            </div>
          ) : (
            <>
              <Button variant="outline" className="w-full" onClick={google}>Continue with Google</Button>
              <div className="my-5 flex items-center gap-3 text-xs text-muted-foreground"><div className="h-px flex-1 bg-border" />or<div className="h-px flex-1 bg-border" /></div>
              <Tabs defaultValue="signin">
                <TabsList className="grid w-full grid-cols-2"><TabsTrigger value="signin">Sign in</TabsTrigger><TabsTrigger value="signup">Create account</TabsTrigger></TabsList>
                <TabsContent value="signin">
                  <form onSubmit={signIn} className="mt-4 space-y-4">
                    <div><Label htmlFor="e1">Email</Label><Input id="e1" name="email" type="email" required className="mt-1.5" /></div>
                    <div><Label htmlFor="p1">Password</Label><Input id="p1" name="password" type="password" required className="mt-1.5" /></div>
                    <Button type="submit" className="w-full" disabled={busy}>{busy ? "Signing in…" : "Sign in"}</Button>
                  </form>
                </TabsContent>
                <TabsContent value="signup">
                  <form onSubmit={signUp} className="mt-4 space-y-4">
                    <div><Label htmlFor="n2">Full name</Label><Input id="n2" name="name" required className="mt-1.5" /></div>
                    <div><Label htmlFor="e2">Email</Label><Input id="e2" name="email" type="email" required className="mt-1.5" /></div>
                    <div><Label htmlFor="p2">Password</Label><Input id="p2" name="password" type="password" minLength={8} required className="mt-1.5" /></div>
                    <Button type="submit" className="w-full" disabled={busy}>{busy ? "Creating…" : "Create account"}</Button>
                  </form>
                </TabsContent>
              </Tabs>
            </>
          )}
        </div>
      </section>
    </SiteShell>
  );
}
