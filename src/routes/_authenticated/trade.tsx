import { useMemo, useState } from "react";
import { redirect, createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Area, AreaChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SampleDataBadge } from "@/components/brand";
import { PageTitle, Panel } from "@/components/panel";
import { PositionsTable } from "@/components/positions-table";
import { useLiveMarket, useLiveChart } from "@/hooks/use-live-market";
import { quoteIsFresh } from "@/lib/live-market";
import { useNowSec } from "@/hooks/use-platform";
import { supabase } from "@/integrations/supabase/client";
import { summarize } from "@/lib/account";
import { money, signedMoney } from "@/lib/format";
import { formatPrice, MARGIN_PER_LOT, PAIRS, priceSeries, samplePrice } from "@/lib/market";
import { positionsQuery, profileQuery, transactionsQuery } from "@/lib/queries";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/trade")({
  // Demo pages are retired: the site offers the Professional account only.
  beforeLoad: () => { throw redirect({ to: "/real", replace: true }); },
  head: () => ({ meta: [{ title: "Trade — Worldwide Forex Trading Company" }] }),
  component: TradePage,
});

const RANGES = [
  { label: "15m", span: 900 },
  { label: "1H", span: 3600 },
  { label: "4H", span: 14400 },
  { label: "1D", span: 86400 },
] as const;

function TradePage() {
  const { user } = Route.useRouteContext();
  const queryClient = useQueryClient();
  const now = useNowSec(1000);
  const [symbol, setSymbol] = useState<string>(PAIRS[0].symbol);
  const [span, setSpan] = useState<number>(3600);
  const [lots, setLots] = useState("0.10");
  const [error, setError] = useState<string | null>(null);

  const { data: profile } = useQuery(profileQuery(user.id));
  const { data: txs = [] } = useQuery(transactionsQuery(user.id));
  const { data: positions = [] } = useQuery(positionsQuery(user.id));
  const s = summarize(Number(profile?.balance ?? 0), txs, positions);
  const suspended = profile?.status === "suspended";

  const market = useLiveMarket();
  const quotes = market.data?.quotes ?? [];
  const quote = quotes.find(q => q.pair === symbol);
  const live = !market.data?.error && quoteIsFresh(quote, now);
  const chart = useLiveChart(symbol, span, live);
  const price = live && quote ? Number(quote.price) : samplePrice(symbol, now);
  // Redraw the chart every five seconds rather than every tick.
  const chartEnd = Math.floor(now / 5) * 5;
  const sampleSeries = useMemo(() => priceSeries(symbol, chartEnd, span, 140), [symbol, chartEnd, span]);
  const series = live ? (chart.data ?? []) : sampleSeries;
  const lotsValue = Number(lots);
  const margin = Number.isFinite(lotsValue) ? lotsValue * MARGIN_PER_LOT : 0;

  const openTrade = useMutation({
    mutationFn: async (side: "buy" | "sell") => {
      const { error: err } = await supabase.rpc("open_position", { _pair: symbol, _side: side, _lots: lotsValue });
      if (err) throw err;
      return side;
    },
    onSuccess: (side) => {
      toast.success(`Simulated ${side} order filled: ${lotsValue.toFixed(2)} lots ${symbol}`);
      void queryClient.invalidateQueries();
    },
    onError: (e: Error) => setError(e.message),
  });

  const closeTrade = useMutation({
    mutationFn: async (id: string) => {
      const { data, error: err } = await supabase.rpc("close_position", { _id: id });
      if (err) throw err;
      return Number(data ?? 0);
    },
    onSuccess: (pnl) => {
      toast.success(`Position closed. Simulated result ${signedMoney(pnl)}`);
      void queryClient.invalidateQueries();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  function place(side: "buy" | "sell") {
    setError(null);
    if (!Number.isFinite(lotsValue) || lotsValue < 0.01 || lotsValue > 10) {
      return setError("Trade size must be between 0.01 and 10 lots.");
    }
    if (margin > s.available) return setError("Not enough available balance for the required margin.");
    openTrade.mutate(side);
  }

  const open = positions.filter((p) => p.status === "open");
  const closed = positions.filter((p) => p.status === "closed");

  return (
    <>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <PageTitle title="Trade" subtitle="Demo forex trading. Real account coming soon." />
        {live ? <span className="rounded-full border border-success/40 bg-success/10 px-3 py-1 text-xs font-semibold text-success">Live forex · Twelve Data</span> : <SampleDataBadge />}
      </div>

      <p className="mb-4 rounded-lg border bg-card px-4 py-3 text-sm text-muted-foreground">
        {market.isPending ? "Checking live market connection…" : live ? `Latest quote: ${new Date(quote?.quoted_at ?? "").toLocaleString("en-GB")}. Quotes refresh about once a minute while this screen is open. All orders remain demo trades.` : market.data?.error ?? "Live quotes are unavailable or stale. Labelled sample prices are active."}
      </p>
      <div className="grid gap-5 lg:grid-cols-[17rem_minmax(0,1fr)]">
        <Panel title="Market watchlist" className="min-w-0 self-start overflow-hidden">
          <ul className="-mx-1 flex gap-2 overflow-x-auto pb-1 lg:block lg:space-y-1 lg:overflow-visible lg:pb-0">
            {PAIRS.map((p) => {
              const q = quotes.find(q => q.pair === p.symbol);
              const fresh = !market.data?.error && quoteIsFresh(q, now);
              const current = fresh && q ? Number(q.price) : samplePrice(p.symbol, now);
              const before = samplePrice(p.symbol, now - 3600);
              const change = fresh && q ? Number(q.percent_change) : ((current - before) / before) * 100;
              const active = p.symbol === symbol;
              return (
                <li key={p.symbol} className="shrink-0">
                  <button
                    type="button"
                    onClick={() => setSymbol(p.symbol)}
                    aria-pressed={active}
                    className={cn(
                      "grid w-44 grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-lg border px-3 py-2 text-left lg:w-full",
                      active ? "border-primary/60 bg-primary/10" : "border-transparent hover:bg-accent",
                    )}
                  >
                    <span className="text-sm font-medium">{p.symbol}<span className="block text-[10px] text-muted-foreground">{fresh ? "Live" : "Sample"}</span></span>
                    <span className="text-right">
                      <span className="tnum block text-sm">{formatPrice(p.symbol, current)}</span>
                      <span className={cn("tnum block text-xs", change >= 0 ? "text-success" : "text-destructive")}>
                        {change >= 0 ? "+" : ""}
                        {change.toFixed(2)}%
                      </span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </Panel>

        <div className="grid min-w-0 gap-5 xl:grid-cols-[minmax(0,1fr)_18rem]">
          <Panel>
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <p className="text-sm text-muted-foreground">{symbol}</p>
                <p className="tnum text-3xl font-semibold">{formatPrice(symbol, price)}</p>
              </div>
              <div className="flex gap-1" role="group" aria-label="Chart range">
                {RANGES.map((r) => (
                  <button
                    key={r.label}
                    type="button"
                    onClick={() => setSpan(r.span)}
                    aria-pressed={span === r.span}
                    className={cn(
                      "rounded-md px-2.5 py-1 text-xs font-medium",
                      span === r.span ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-accent",
                    )}
                  >
                    {r.label}
                  </button>
                ))}
              </div>
            </div>
            <div className="mt-4 h-64 sm:h-80">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={series} margin={{ top: 5, right: 5, bottom: 0, left: 0 }}>
                  <defs>
                    <linearGradient id="priceFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="var(--primary)" stopOpacity={0.3} />
                      <stop offset="100%" stopColor="var(--primary)" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <XAxis
                    dataKey="t"
                    type="number"
                    domain={["dataMin", "dataMax"]}
                    tickFormatter={(v: number) =>
                      new Date(v * 1000).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })
                    }
                    tick={{ fill: "var(--muted-foreground)", fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                    minTickGap={50}
                  />
                  <YAxis
                    orientation="right"
                    domain={["auto", "auto"]}
                    width={62}
                    tickFormatter={(v: number) => formatPrice(symbol, v)}
                    tick={{ fill: "var(--muted-foreground)", fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    contentStyle={{ background: "var(--popover)", border: "1px solid var(--border)", borderRadius: 8, fontSize: 12 }}
                    labelFormatter={(v: number) => new Date(v * 1000).toLocaleString("en-GB")}
                    formatter={(v: number) => [formatPrice(symbol, v), live ? "Live price" : "Sample price"]}
                  />
                  <Area
                    type="monotone"
                    dataKey="price"
                    stroke="var(--primary)"
                    strokeWidth={2}
                    fill="url(#priceFill)"
                    isAnimationActive={false}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
            <p className="mt-3 text-xs text-muted-foreground">
              {live ? (series.length ? "Historical prices from Twelve Data. Demo trades only." : "Live chart history is loading or unavailable — no sample chart is shown as live.") : "Sample data for demonstration. These are not live quotes."}
            </p>
          </Panel>

          <Panel title="Order ticket" className="self-start">
            <div className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="lots">Size (lots)</Label>
                <Input id="lots" inputMode="decimal" value={lots} onChange={(e) => setLots(e.target.value)} disabled={suspended} />
              </div>
              <dl className="space-y-1.5 text-sm">
                <div className="flex justify-between gap-3">
                  <dt className="text-muted-foreground">Required margin</dt>
                  <dd className="tnum font-medium">{money(margin)}</dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="text-muted-foreground">Available balance</dt>
                  <dd className="tnum font-medium">{money(s.available)}</dd>
                </div>
              </dl>
              {error && (
                <p role="alert" className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive">
                  {error}
                </p>
              )}
              <div className="grid grid-cols-2 gap-2">
                <Button
                  className="h-auto flex-col gap-0 bg-success py-2 text-primary-foreground hover:bg-success/90"
                  disabled={suspended || openTrade.isPending}
                  onClick={() => place("buy")}
                >
                  <span className="font-semibold">Buy</span>
                  <span className="tnum text-xs">{formatPrice(symbol, price)}</span>
                </Button>
                <Button
                  variant="destructive"
                  className="h-auto flex-col gap-0 py-2"
                  disabled={suspended || openTrade.isPending}
                  onClick={() => place("sell")}
                >
                  <span className="font-semibold">Sell</span>
                  <span className="tnum text-xs">{formatPrice(symbol, price)}</span>
                </Button>
              </div>
              <p className="text-xs leading-relaxed text-muted-foreground">
                Simulated orders only. Margin is {money(MARGIN_PER_LOT)} per lot of simulated balance.
              </p>
            </div>
          </Panel>
        </div>
      </div>

      <Panel className="mt-5" title={`Open positions (${open.length})`}>
        <PositionsTable
          rows={open}
          nowSec={now}
          liveQuotes={quotes}
          onClose={(id) => closeTrade.mutate(id)}
          closing={closeTrade.isPending}
          empty="You have no open positions."
        />
      </Panel>
      <Panel className="mt-5" title="Trading history">
        <PositionsTable rows={closed} empty="Closed trades will appear here." />
      </Panel>
    </>
  );
}
