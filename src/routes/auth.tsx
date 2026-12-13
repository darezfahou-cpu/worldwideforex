import { useState } from "react";
import { createFileRoute, Link, useRouter } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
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

  function start() {
    setError(null);
    setBusy(true);
    const options = { callbackURL: "/dashboard", errorCallbackURL: "/auth", locale: "en" };
    const pending = register ? lovable.auth.signUp(options) : lovable.auth.signIn(options);
    void pending
      .then(async (result) => {
        if (result?.error) setError(result.error.message || "Sign-in did not complete. Please try again.");
        else await router.invalidate();
      })
      .finally(() => setBusy(false));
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
              <Button type="button" className="w-full" disabled={busy} onClick={start}>
                {busy ? "Please wait…" : register ? "Create account" : "Login"}
              </Button>
              <p className="text-xs leading-relaxed text-muted-foreground">
                You continue on our secure sign-in page, with email and password, an email code, Google or Lovable.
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
