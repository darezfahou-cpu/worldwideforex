import { createFileRoute, Link, Outlet, redirect, useNavigate, useRouter } from "@tanstack/react-router";
import type { ErrorComponentProps } from "@tanstack/react-router";
import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { CandlestickChart, LayoutDashboard, LogOut, ShieldCheck, UserRound, Wallet } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Logo, SimulatedNote } from "@/components/brand";
import { lovable } from "@/integrations/lovable-client";
import { ensureAccount } from "@/lib/account-setup.functions";
import { isAdminQuery, profileQuery } from "@/lib/queries";
import { savePendingRegistration } from "@/lib/registration";
import { SUPPORT_EMAIL, SUPPORT_WHATSAPP, SUPPORT_WHATSAPP_URL } from "@/lib/support";

// Everything under this layout needs a signed-in customer. The session lives in the browser,
// so the gate runs client-side only.
export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: ({ context }) => {
    const user = context.session?.user;
    if (!user) throw redirect({ to: "/auth" });
    return { user };
  },
  loader: async ({ context }) => {
    await ensureAccount();
    await savePendingRegistration(context.user.id);
    await Promise.all([
      context.queryClient.ensureQueryData(profileQuery(context.user.id)),
      context.queryClient.ensureQueryData(isAdminQuery(context.user.id)),
    ]);
  },
  head: () => ({ meta: [{ name: "robots", content: "noindex" }] }),
  errorComponent: ShellError,
  notFoundComponent: () => <p className="p-8 text-center text-muted-foreground">Page not found.</p>,
  component: Shell,
});

function ShellError({ error, reset }: ErrorComponentProps) {
  const router = useRouter();
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4 px-4 text-center">
      <h1 className="text-xl font-semibold">Your account could not be loaded</h1>
      <p className="text-sm text-muted-foreground">{error instanceof Error ? error.message : "Please try again."}</p>
      <Button
        onClick={() => {
          void router.invalidate();
          reset();
        }}
      >
        Try again
      </Button>
    </div>
  );
}

const links = [
  { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { to: "/wallet", label: "Wallet", icon: Wallet },
  { to: "/trade", label: "Trade", icon: CandlestickChart },
  { to: "/real", label: "Professional", mobileLabel: "Pro", icon: Wallet },
  { to: "/profile", label: "Profile", icon: UserRound },
] as const;

function Shell() {
  const { user } = Route.useRouteContext();
  const { data: profile } = useSuspenseQuery(profileQuery(user.id));
  const { data: isAdmin } = useSuspenseQuery(isAdminQuery(user.id));
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const router = useRouter();

  async function signOut() {
    await queryClient.cancelQueries();
    queryClient.clear();
    await lovable.auth.signOut({ callbackURL: "/" });
    await router.invalidate();
    await navigate({ to: "/", replace: true });
  }

  const linkClass =
    "flex items-center gap-2 rounded-md px-3 py-2 text-sm text-muted-foreground hover:text-foreground data-[status=active]:bg-accent data-[status=active]:text-foreground";

  return (
    <div className="min-h-screen pb-[calc(5rem+env(safe-area-inset-bottom))] lg:pb-0">
      <header className="sticky top-0 z-40 border-b bg-background/90 backdrop-blur-md">
        <div className="mx-auto grid h-16 max-w-6xl grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-6">
            <Logo compact />
            <nav className="hidden items-center gap-1 lg:flex" aria-label="Account">
              {links.map((l) => (
                <Link key={l.to} to={l.to} className={linkClass} aria-label={l.to === "/real" ? "Professional Trading Account" : undefined}>
                  <l.icon className="size-4" />
                  {l.label}
                </Link>
              ))}
              {isAdmin && (
                <Link to="/admin" className={linkClass}>
                  <ShieldCheck className="size-4" />
                  Admin
                </Link>
              )}
            </nav>
          </div>
          <div className="flex items-center gap-2">
            {isAdmin && (
              <Button asChild size="sm" variant="outline" className="min-h-11 lg:hidden">
                <Link to="/admin">Admin</Link>
              </Button>
            )}
            <Button size="sm" variant="ghost" className="min-h-11" onClick={signOut}>
              <LogOut />
              Log out
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6">
        {profile?.status === "suspended" && (
          <p role="alert" className="mb-4 rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm wrap-anywhere text-destructive">
            Your account is suspended. You can view your information, but new transactions and trades are
            disabled. Please contact support on WhatsApp{" "}
            <a href={SUPPORT_WHATSAPP_URL} target="_blank" rel="noreferrer" className="underline">
              {SUPPORT_WHATSAPP}
            </a>{" "}
            or at{" "}
            <a href={`mailto:${SUPPORT_EMAIL}`} className="underline">
              {SUPPORT_EMAIL}
            </a>
            .
          </p>
        )}
        <div className="mb-4 grid gap-3 sm:grid-cols-2">
          <div className="rounded-lg border border-primary/50 bg-primary/10 px-4 py-3">
            <p className="text-sm font-semibold text-primary">Demo account · Active</p>
            <p className="mt-1 text-xs text-muted-foreground">Practise with simulated funds. Your dashboard, wallet and trades use this account.</p>
          </div>
          <Link
            to="/real"
            aria-label="Open Professional Trading Account"
            className="rounded-lg border bg-card px-4 py-3 transition-colors hover:border-primary/50 hover:bg-accent/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <p className="text-sm font-semibold">Professional Trading Account · Simulated</p>
            <p className="mt-1 text-xs text-muted-foreground">Independent virtual balance, positions and transaction history. No real money is accepted.</p>
          </Link>
        </div>
        <SimulatedNote className="mb-5" />
        <Outlet />
      </main>

      <nav className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t bg-background/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md lg:hidden" aria-label="Account">
        {links.map((l) => (
          <Link
            key={l.to}
            to={l.to}
            aria-label={l.to === "/real" ? "Professional Trading Account" : l.label}
            className="flex min-w-0 flex-col items-center gap-1 py-2.5 text-[10px] leading-tight text-muted-foreground data-[status=active]:text-primary"
          >
            <l.icon className="size-5" />
            {"mobileLabel" in l ? l.mobileLabel : l.label}
          </Link>
        ))}
      </nav>
    </div>
  );
}
