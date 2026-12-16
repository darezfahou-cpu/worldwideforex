import { useEffect, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { Clock3, Image as ImageIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageTitle, Panel } from "@/components/panel";
import { getDepositInstructions } from "@/lib/deposit.functions";
import { countdownText, DEPOSIT_COUNTDOWN_MS, depositDeadline, parseDepositAmount } from "@/lib/deposit";
import { money } from "@/lib/format";

const description = "Simulated deposit instructions with a 30-minute countdown and an administrator-provided image. No real payment is collected.";

export const Route = createFileRoute("/_authenticated/deposit")({
  validateSearch: (search: Record<string, unknown>): { amount?: number } => {
    const amount = parseDepositAmount(search["amount"]);
    return amount === null ? {} : { amount };
  },
  head: () => ({
    meta: [
      { title: "Deposit Instructions — Worldwide Forex Trading Company" },
      { name: "description", content: description },
      { property: "og:title", content: "Simulated Deposit Instructions — Worldwide Forex" },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: DepositInstructionsPage,
});

function DepositInstructionsPage() {
  const { amount } = Route.useSearch();
  const readInstructions = useServerFn(getDepositInstructions);
  const { data, isPending, error } = useQuery({
    queryKey: ["deposit-instructions"],
    queryFn: () => readInstructions({ data: {} }),
    enabled: amount !== undefined,
    staleTime: 60_000,
    refetchInterval: 240_000,
    retry: false,
  });
  const [deadline, setDeadline] = useState<number | null>(null);
  const [now, setNow] = useState<number | null>(null);

  useEffect(() => {
    if (amount === undefined) {
      setDeadline(null);
      return;
    }
    const key = `simulated-deposit-deadline:${amount}`;
    const current = Date.now();
    const stored = Number(sessionStorage.getItem(key));
    const nextDeadline = Number.isFinite(stored) && stored > current ? stored : depositDeadline(current);
    sessionStorage.setItem(key, String(nextDeadline));
    setDeadline(nextDeadline);
    setNow(current);
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [amount]);

  if (amount === undefined) {
    return (
      <Panel title="Deposit amount required">
        <p className="text-sm text-muted-foreground">Enter a valid amount under Funding before opening deposit instructions.</p>
        <Button asChild className="mt-4"><Link to="/real" search={{ tab: "funding" }}>Return to funding</Link></Button>
      </Panel>
    );
  }

  const remaining = deadline === null || now === null ? DEPOSIT_COUNTDOWN_MS : Math.max(0, deadline - now);
  const expired = remaining <= 0;

  return (
    <div className="mx-auto max-w-2xl">
      <PageTitle title="Deposit instructions" subtitle="Simulated demonstration only · No real payment is collected or credited." />
      <Panel>
        <div className="grid grid-cols-2 gap-3" data-no-edit>
          <div className="rounded-lg border bg-background p-4">
            <p className="text-xs uppercase tracking-wider text-muted-foreground">Amount entered</p>
            <p className="tnum mt-2 text-xl font-semibold text-primary">{money(amount)}</p>
          </div>
          <div className="rounded-lg border bg-background p-4">
            <p className="flex items-center gap-1.5 text-xs uppercase tracking-wider text-muted-foreground"><Clock3 className="size-3.5" /> Time remaining</p>
            <p className="tnum mt-2 text-xl font-semibold" role="timer" aria-live="off">{countdownText(remaining)}</p>
          </div>
        </div>

        {expired && (
          <p role="alert" className="mt-4 rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive">
            This 30-minute demonstration session has expired. Return to funding to start again.
          </p>
        )}

        <div className="mt-5">
          <h2 className="text-sm font-semibold">Administrator-provided image</h2>
          <p className="mt-1 text-xs text-muted-foreground">This image is illustrative and is not a real payment destination.</p>
          <div className="mt-3 flex min-h-64 items-center justify-center overflow-hidden rounded-lg border border-dashed bg-background p-4">
            {isPending ? (
              <p className="text-sm text-muted-foreground">Loading image…</p>
            ) : error ? (
              <p role="alert" className="text-center text-sm text-destructive">{error.message}</p>
            ) : data?.imageUrl ? (
              <img src={data.imageUrl} alt="Administrator-provided simulated deposit instructions" className="max-h-96 w-full rounded-md object-contain" />
            ) : (
              <div className="text-center text-muted-foreground">
                <ImageIcon className="mx-auto size-10" aria-hidden="true" />
                <p className="mt-3 text-sm">No deposit image has been published yet.</p>
              </div>
            )}
          </div>
        </div>

        <p className="mt-5 text-sm leading-relaxed text-muted-foreground">
          The countdown is for this demonstration only. It does not reserve a payment, change your balance or create a transaction.
        </p>
        <Button asChild variant="outline" className="mt-5 w-full"><Link to="/real" search={{ tab: "funding" }}>Return to funding</Link></Button>
      </Panel>
    </div>
  );
}
