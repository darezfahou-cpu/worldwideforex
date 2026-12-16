import { useState } from "react";
import { createFileRoute, Link, useRouter } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Logo } from "@/components/brand";
import { useSessionUser } from "@/hooks/use-platform";
import { lovable } from "@/integrations/lovable-client";
import { cn } from "@/lib/utils";
import { PENDING_PROFILE_KEY, registrationSchema } from "@/lib/registration";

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
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [country, setCountry] = useState("");
  const [blocked, setBlocked] = useState(false);
  const base = { callbackURL: "/real", errorCallbackURL: "/auth", locale: "en" };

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

  function withEmail(e: React.FormEvent) {
    e.preventDefault();
    const value = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
      setError("Please enter a valid email address.");
      return;
    }
    if (register) {
      const details = registrationSchema.safeParse({ full_name: fullName, phone, country });
      if (!details.success) {
        setError(details.error.issues[0]?.message ?? "Please complete your details.");
        return;
      }
      localStorage.setItem(PENDING_PROFILE_KEY, JSON.stringify(details.data));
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
              <Link to="/real">Go to my account</Link>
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
              <form onSubmit={withEmail} className="space-y-3" noValidate>
                {register && (
                  <>
                    <div className="space-y-1.5">
                      <Label htmlFor="auth-name">Full name</Label>
                      <Input id="auth-name" autoComplete="name" value={fullName} onChange={(e) => setFullName(e.target.value)} />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="auth-phone">Phone number</Label>
                      <Input id="auth-phone" type="tel" autoComplete="tel" inputMode="tel" placeholder="+1 555 123 4567" value={phone} onChange={(e) => setPhone(e.target.value)} />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="auth-country">Country</Label>
                      <Input id="auth-country" autoComplete="country-name" value={country} onChange={(e) => setCountry(e.target.value)} />
                    </div>
                  </>
                )}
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
                Balances and trades on this platform are simulated. No real money is accepted or paid out.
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
