import { redirect, createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Area, AreaChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Button } from "@/components/ui/button";
import { PageTitle, Panel, Stat } from "@/components/panel";
import { StatusBadge } from "@/components/status-badge";
import { TransactionsTable } from "@/components/transactions-table";
import { useLiveMarket } from "@/hooks/use-live-market";
import { quoteIsFresh } from "@/lib/live-market";
import { useNowSec } from "@/hooks/use-platform";
import { accountId, summarize } from "@/lib/account";
import { dateTime, money, signedMoney } from "@/lib/format";
import { pnlUsd, samplePrice } from "@/lib/market";
import { positionsQuery, profileQuery, transactionsQuery } from "@/lib/queries";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/dashboard")({
  // Demo pages are retired: the site offers the Professional account only.
  beforeLoad: () => { throw redirect({ to: "/real", replace: true }); },
  head: () => ({ meta: [{ title: "Dashboard — Worldwide Forex Trading Company" }] }),
  component: Dashboard,
});

function Dashboard() {
  const { user } = Route.useRouteContext();
  const { data: profile } = useQuery(profileQuery(user.id));
  const { data: txs = [] } = useQuery(transactionsQuery(user.id));
  const { data: positions = [] } = useQuery(positionsQuery(user.id));
  const now = useNowSec(2000);
  const market = useLiveMarket();

  const s = summarize(Number(profile?.balance ?? 0), txs, positions);
  const open = positions.filter((p) => p.status === "open");
  const unrealized = open.reduce(
    (a, p) => {
      const q = market.data?.quotes.find(q => q.pair === p.pair);
      const current = p.price_source === "live" ? (quoteIsFresh(q, now) && q ? q.price : Number(p.open_price)) : samplePrice(p.pair, now);
      return a + pnlUsd(p.pair, p.side, Number(p.lots), Number(p.open_price), current);
    },
    0,
  );

  // Balance over time: approved transactions and closed trades, oldest first.
  const events = [
    ...txs
      .filter((t) => t.status === "approved")
      .map((t) => ({
        at: t.reviewed_at ?? t.created_at,
        delta: t.type === "deposit" ? Number(t.amount) : -Number(t.amount),
      })),
    ...positions
      .filter((p) => p.status === "closed" && p.closed_at)
      .map((p) => ({ at: p.closed_at ?? p.opened_at, delta: Number(p.pnl ?? 0) })),
  ].sort((a, b) => a.at.localeCompare(b.at));
  let running = 0;
  const history = events.map((e) => {
    running += e.delta;
    return { at: new Date(e.at).getTime(), balance: Math.round(running * 100) / 100 };
  });
  if (history.length > 0) history.push({ at: Date.now(), balance: s.balance });

  const activity = [
    ...txs.map((t) => ({
      id: t.id,
      at: t.created_at,
      title: `${t.type === "deposit" ? "Deposit" : "Withdrawal"} of ${money(t.amount)}`,
      status: t.status,
    })),
    ...positions.map((p) => ({
      id: p.id,
      at: p.status === "closed" ? (p.closed_at ?? p.opened_at) : p.opened_at,
      title:
        p.status === "closed"
          ? `Closed ${p.side} ${p.pair} (${signedMoney(Number(p.pnl ?? 0))})`
          : `Opened ${p.side} ${Number(p.lots).toFixed(2)} lots ${p.pair}`,
      status: p.status,
    })),
  ]
    .sort((a, b) => b.at.localeCompare(a.at))
    .slice(0, 6);

  return (
    <>
      <PageTitle
        title={`Welcome, ${profile?.full_name || "trader"}`}
        subtitle={profile ? `Account ID ${accountId(profile.account_no)}` : undefined}
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Account balance" value={money(s.balance)} hint="Simulated" tone="gold" />
        <Stat label="Available balance" value={money(s.available)} hint="After pending withdrawals and margin" />
        <Stat label="Total deposits" value={money(s.totalDeposits)} hint="Approved, incl. demo credit" />
        <Stat label="Total withdrawals" value={money(s.totalWithdrawals)} hint="Approved" />
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-[1.5fr_1fr]">
        <Panel title="Account overview">
          {history.length > 1 ? (
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={history} margin={{ top: 5, right: 5, bottom: 0, left: 0 }}>
                  <defs>
                    <linearGradient id="balanceFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="var(--primary)" stopOpacity={0.35} />
                      <stop offset="100%" stopColor="var(--primary)" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <XAxis
                    dataKey="at"
                    type="number"
                    domain={["dataMin", "dataMax"]}
                    tickFormatter={(v: number) => new Date(v).toLocaleDateString("en-GB", { day: "2-digit", month: "short" })}
                    tick={{ fill: "var(--muted-foreground)", fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                    minTickGap={50}
                  />
                  <YAxis
                    domain={["auto", "auto"]}
                    width={56}
                    tickFormatter={(v: number) => `$${Math.round(v).toLocaleString("en-US")}`}
                    tick={{ fill: "var(--muted-foreground)", fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    contentStyle={{ background: "var(--popover)", border: "1px solid var(--border)", borderRadius: 8, fontSize: 12 }}
                    labelFormatter={(v: number) => dateTime(new Date(v).toISOString())}
                    formatter={(v: number) => [money(v), "Simulated balance"]}
                  />
                  <Area type="stepAfter" dataKey="balance" stroke="var(--primary)" strokeWidth={2} fill="url(#balanceFill)" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <p className="py-10 text-center text-sm text-muted-foreground">Your balance history will appear here.</p>
          )}
          <p className="mt-3 text-xs text-muted-foreground">Simulated balance over time. Not real money.</p>
        </Panel>

        <Panel
          title="Trading portfolio"
          action={
            <Button asChild size="sm" variant="outline">
              <Link to="/trade">Open trading</Link>
            </Button>
          }
        >
          <dl className="space-y-3 text-sm">
            <Row label="Open positions" value={String(s.openCount)} />
            <Row label="Margin in use" value={money(s.usedMargin)} />
            <Row
              label="Open result"
              value={signedMoney(unrealized)}
              className={unrealized >= 0 ? "text-success" : "text-destructive"}
            />
            <Row
              label="Closed result"
              value={signedMoney(s.realizedPnl)}
              className={s.realizedPnl >= 0 ? "text-success" : "text-destructive"}
            />
            <Row label="Equity" value={money(s.balance + unrealized)} />
          </dl>
          <p className="mt-4 text-xs text-muted-foreground">
            Simulated trading results. Live-price positions use the latest available quote; stale quotes are excluded. Not investment returns.
          </p>
        </Panel>
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-[1fr_1.5fr]">
        <Panel title="Recent activity">
          {activity.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">No activity yet.</p>
          ) : (
            <ul className="divide-y">
              {activity.map((a) => (
                <li key={a.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 py-2.5">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">{a.title}</p>
                    <p className="text-xs text-muted-foreground">{dateTime(a.at)}</p>
                  </div>
                  <StatusBadge status={a.status} />
                </li>
              ))}
            </ul>
          )}
        </Panel>
        <Panel
          title="Transaction history"
          action={
            <Button asChild size="sm" variant="outline">
              <Link to="/wallet">Open wallet</Link>
            </Button>
          }
        >
          <TransactionsTable rows={txs.slice(0, 5)} />
        </Panel>
      </div>

      <Panel className="mt-5">
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
          <div className="min-w-0">
            <h3 className="font-semibold">Profile settings</h3>
            <p className="truncate text-sm text-muted-foreground">{profile?.email}</p>
          </div>
          <Button asChild size="sm" variant="outline">
            <Link to="/profile">Edit profile</Link>
          </Button>
        </div>
      </Panel>
    </>
  );
}

function Row({ label, value, className }: { label: string; value: string; className?: string }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className={cn("tnum font-medium", className)}>{value}</dd>
    </div>
  );
}
