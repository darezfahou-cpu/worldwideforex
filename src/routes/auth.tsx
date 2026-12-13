import { useState } from "react";
import { createFileRoute, Link, useRouter } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Logo } from "@/components/brand";
import { useSessionUser } from "@/hooks/use-platform";
import { lovable } from "@/integrations/lovable-client";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/auth")({
  validateSearch: (s: Record<string, unknown>): { mode?: "register"; error?: string; error_description?: string } => ({
    ...(s["mode"] === "register" ? { mode: "register" as const } : {}),
    ...(typeof s["error"] === "string" ? { error: s["error"] } : {}),
    ...(typeof s["error_description"] === "string" ? { error_description: s["error_description"].slice(0, 300) } : {}),
  }),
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
  const { mode, error: errorCode, error_description } = Route.useSearch();
  const register = mode === "register";
  const router = useRouter();
  const { data: user } = useSessionUser();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(
    errorCode ? error_description || "Sign-in did not complete. Please try again." : null,
  );

  const [email, setEmail] = useState("");
  const [blocked, setBlocked] = useState(false);
  const base = { callbackURL: "/dashboard", errorCallbackURL: "/auth", locale: "en" };

  function handle(pending: Promise<{ error?: { message?: string } | null } | undefined | void>) {
    setError(null);
    setBlocked(false);
    setBusy(true);
    void pending
      .then(async (result) => {
        const err = result && "error" in result ? result.error : null;
        if (err) {
          const framed = typeof window !== "undefined" && window.self !== window.top;
          setError(
            framed
              ? "Your browser blocked the sign-in window. Allow pop-ups for this site, or open the site in a new tab to sign in."
              : err.message || "Sign-in did not complete. Please try again.",
          );
          setBlocked(framed);
        }
        else await router.invalidate();
      })
      .catch(() => setError("Sign-in did not complete. Please try again."))
      .finally(() => setBusy(false));
  }

  function google() {
    handle(lovable.auth.signIn({ ...base, loginMethod: "google" }));
  }

  function withEmail(e: React.FormEvent) {
    e.preventDefault();
    const value = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
      setError("Please enter a valid email address.");
      return;
    }
    const opts = { ...base, loginMethod: "email" as const, loginHint: value };
    handle(register ? lovable.auth.signUp(opts) : lovable.auth.signIn(opts));
  }

  return (
    <div className="bg-hero flex min-h-screen flex-col items-center px-4 py-10">
      <Logo />
      <main className="mt-8 w-full max-w-md rounded-2xl border bg-card p-6 shadow-card sm:p-8">
        {user ? (
          <div className="text-center">
            <h1 className="text-2xl font-semibold">You are logged in</h1>
            <p className="mt-2 text-sm text-muted-foreground">{user.email ?? user.name}</p>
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
            <div className="mt-6 space-y-4">
              {error && (
                <p role="alert" className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive">
                  {error}
                </p>
              )}
              {blocked && (
                <Button type="button" variant="secondary" className="w-full" onClick={() => window.open(window.location.origin + "/auth", "_blank", "noopener")}>
                  Open site in a new tab
                </Button>
              )}
              <Button type="button" variant="outline" className="w-full gap-2 bg-white text-[#1f1f1f] hover:bg-white/90" disabled={busy} onClick={google}>
                <svg aria-hidden="true" viewBox="0 0 48 48" className="h-5 w-5"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/><path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/></svg>
                Continue with Google
              </Button>
              <div className="flex items-center gap-3 text-xs text-muted-foreground">
                <span className="h-px flex-1 bg-border" />or<span className="h-px flex-1 bg-border" />
              </div>
              <form onSubmit={withEmail} className="space-y-3" noValidate>
                <div className="space-y-1.5">
                  <Label htmlFor="auth-email">Email</Label>
                  <Input id="auth-email" type="email" autoComplete="email" inputMode="email" placeholder="you@example.com" value={email} onChange={(e) => setEmail(e.target.value)} />
                </div>
                <Button type="submit" className="w-full" disabled={busy}>
                  {busy ? "Please wait…" : register ? "Create account" : "Login"}
                </Button>
              </form>
              <p className="text-xs leading-relaxed text-muted-foreground">
                {register ? "Next you choose a password or get a code by email." : "Next you enter your password or a code we email you."}
              </p>
            </div>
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
