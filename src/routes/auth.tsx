import { useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Logo } from "@/components/brand";
import { useSessionUser } from "@/hooks/use-platform";
import { supabase } from "@/integrations/supabase/client";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/auth")({
  validateSearch: (s: Record<string, unknown>): { mode?: "register" } =>
    s["mode"] === "register" ? { mode: "register" } : {},
  head: () => ({
    meta: [
      { title: "Login or register — Worldwide Forex Trading Company" },
      { name: "description", content: "Log in to your client account or register a new one." },
      { property: "og:title", content: "Login or register — Worldwide Forex Trading Company" },
      { property: "og:description", content: "Log in to your client account or register a new one." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AuthPage,
});

function AuthPage() {
  const { mode } = Route.useSearch();
  const register = mode === "register";
  const navigate = useNavigate();
  const { data: user } = useSessionUser();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({ fullName: "", email: "", phone: "", password: "" });
  const set = (key: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm((f) => ({ ...f, [key]: e.target.value }));

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const email = form.email.trim().toLowerCase();
    if (register) {
      if (form.fullName.trim().length < 2) return setError("Please enter your full name.");
      if (form.phone.replace(/\D/g, "").length < 7) return setError("Please enter a valid phone number.");
      if (form.password.length < 8) return setError("Your password needs at least 8 characters.");
    }
    setBusy(true);
    try {
      if (register) {
        const { data, error: err } = await supabase.auth.signUp({
          email,
          password: form.password,
          options: {
            emailRedirectTo: window.location.origin,
            data: { full_name: form.fullName.trim(), phone: form.phone.trim() },
          },
        });
        if (err) throw err;
        if (!data.session) {
          setError("Your account was created. Please log in to continue.");
          return;
        }
        toast.success("Welcome — your account is ready.");
      } else {
        const { error: err } = await supabase.auth.signInWithPassword({ email, password: form.password });
        if (err) throw err;
      }
      await navigate({ to: "/dashboard" });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="bg-hero flex min-h-screen flex-col items-center px-4 py-10">
      <Logo />
      <main className="mt-8 w-full max-w-md rounded-2xl border bg-card p-6 shadow-card sm:p-8">
        {user ? (
          <div className="text-center">
            <h1 className="text-2xl font-semibold">You are logged in</h1>
            <p className="mt-2 text-sm text-muted-foreground">{user.email}</p>
            <Button asChild className="mt-6 w-full">
              <Link to="/dashboard">Go to my dashboard</Link>
            </Button>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-2 rounded-lg bg-muted p-1 text-sm font-medium" role="tablist">
              <Link
                to="/auth"
                role="tab"
                aria-selected={!register}
                className={cn("rounded-md py-2 text-center", !register ? "bg-background text-foreground" : "text-muted-foreground")}
              >
                Login
              </Link>
              <Link
                to="/auth"
                search={{ mode: "register" }}
                role="tab"
                aria-selected={register}
                className={cn("rounded-md py-2 text-center", register ? "bg-background text-foreground" : "text-muted-foreground")}
              >
                Register
              </Link>
            </div>
            <h1 className="mt-6 text-2xl font-semibold">{register ? "Create your account" : "Welcome back"}</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              {register ? "It takes less than a minute." : "Log in to open your dashboard."}
            </p>
            <form onSubmit={submit} className="mt-6 space-y-4">
              {register && (
                <div className="space-y-1.5">
                  <Label htmlFor="fullName">Full name</Label>
                  <Input id="fullName" autoComplete="name" required maxLength={100} value={form.fullName} onChange={set("fullName")} />
                </div>
              )}
              <div className="space-y-1.5">
                <Label htmlFor="email">Email address</Label>
                <Input id="email" type="email" autoComplete="email" required maxLength={255} value={form.email} onChange={set("email")} />
              </div>
              {register && (
                <div className="space-y-1.5">
                  <Label htmlFor="phone">Phone number</Label>
                  <Input id="phone" type="tel" autoComplete="tel" required maxLength={30} value={form.phone} onChange={set("phone")} />
                </div>
              )}
              <div className="space-y-1.5">
                <Label htmlFor="password">Password</Label>
                <Input
                  id="password"
                  type="password"
                  autoComplete={register ? "new-password" : "current-password"}
                  required
                  maxLength={72}
                  value={form.password}
                  onChange={set("password")}
                />
              </div>
              {error && (
                <p role="alert" className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive">
                  {error}
                </p>
              )}
              <Button type="submit" className="w-full" disabled={busy}>
                {busy ? "Please wait…" : register ? "Create account" : "Login"}
              </Button>
            </form>
            {register && (
              <p className="mt-4 text-xs leading-relaxed text-muted-foreground">
                New accounts receive a simulated demo balance. It is not real money.
              </p>
            )}
          </>
        )}
      </main>
      <Link to="/" className="mt-6 text-sm text-muted-foreground hover:text-foreground">
        ← Back to home
      </Link>
    </div>
  );
}
