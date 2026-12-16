import { useState } from "react";
import { redirect, createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { PageTitle, Panel, Stat } from "@/components/panel";
import { TransactionsTable } from "@/components/transactions-table";
import { supabase } from "@/integrations/supabase/client";
import { summarize } from "@/lib/account";
import { money } from "@/lib/format";
import { positionsQuery, profileQuery, transactionsQuery } from "@/lib/queries";
import { cn } from "@/lib/utils";

type Filter = "deposit" | "withdrawal";

export const Route = createFileRoute("/_authenticated/wallet")({
  // Demo pages are retired: the site offers the Professional account only.
  beforeLoad: () => { throw redirect({ to: "/real", replace: true }); },
  validateSearch: (s: Record<string, unknown>): { type?: Filter } =>
    s["type"] === "deposit" || s["type"] === "withdrawal" ? { type: s["type"] } : {},
  head: () => ({ meta: [{ title: "Wallet — Worldwide Forex Trading Company" }] }),
  component: WalletPage,
});

const METHODS = ["Bank transfer", "Debit or credit card", "E-wallet"];

function WalletPage() {
  const { user } = Route.useRouteContext();
  const { type } = Route.useSearch();
  const { data: profile } = useQuery(profileQuery(user.id));
  const { data: txs = [] } = useQuery(transactionsQuery(user.id));
  const { data: positions = [] } = useQuery(positionsQuery(user.id));
  const s = summarize(Number(profile?.balance ?? 0), txs, positions);
  const suspended = profile?.status === "suspended";
  const rows = type ? txs.filter((t) => t.type === type) : txs;
  const pending = txs.filter((t) => t.status === "pending").length;

  const tab = (active: boolean) =>
    cn("rounded-md px-3 py-1.5 text-sm", active ? "bg-accent text-foreground" : "text-muted-foreground hover:text-foreground");

  return (
    <>
      <PageTitle title="Wallet" subtitle="Request simulated deposits and withdrawals and follow their status." />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
        <Stat label="Account balance" value={money(s.balance)} hint="Simulated" tone="gold" />
        <Stat label="Available balance" value={money(s.available)} hint="Can be withdrawn or traded" />
        <div className="col-span-2 lg:col-span-1">
          <Stat label="Pending requests" value={String(pending)} hint="Waiting for administrator review" />
        </div>
      </div>

      <div className="mt-5 grid gap-5 md:grid-cols-2">
        <RequestForm kind="deposit" disabled={suspended} />
        <RequestForm kind="withdrawal" disabled={suspended} max={s.available} />
      </div>

      <Panel
        className="mt-5"
        title="Transaction history"
        action={
          <div className="flex gap-1">
            <Link to="/wallet" className={tab(!type)}>All</Link>
            <Link to="/wallet" search={{ type: "deposit" }} className={tab(type === "deposit")}>Deposits</Link>
            <Link to="/wallet" search={{ type: "withdrawal" }} className={tab(type === "withdrawal")}>Withdrawals</Link>
          </div>
        }
      >
        <TransactionsTable rows={rows} />
      </Panel>
    </>
  );
}

function RequestForm({ kind, disabled, max }: { kind: Filter; disabled: boolean; max?: number }) {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [amount, setAmount] = useState("");
  const [method, setMethod] = useState(METHODS[0] ?? "");
  const [error, setError] = useState<string | null>(null);
  const isDeposit = kind === "deposit";

  const request = useMutation({
    mutationFn: async (value: number) => {
      const { error: err } = await supabase.rpc("request_transaction", {
        _type: kind,
        _amount: value,
        _method: method,
      });
      if (err) throw err;
    },
    onSuccess: () => {
      toast.success(`${isDeposit ? "Deposit" : "Withdrawal"} request submitted — status: Pending`);
      setAmount("");
      void queryClient.invalidateQueries();
    },
    onError: (e: Error) => setError(e.message),
  });

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const value = Number(amount);
    if (!Number.isFinite(value) || value <= 0) return setError("Enter an amount greater than zero.");
    if (value > 1_000_000) return setError("The maximum per request is $1,000,000.");
    if (max !== undefined && value > max) return setError("Amount exceeds your available balance.");
    if (isDeposit) {
      if (Math.abs(value * 100 - Math.round(value * 100)) > 1e-8) return setError("Use at most two decimal places.");
      void navigate({ to: "/deposit", search: { amount: value } });
      return;
    }
    request.mutate(value);
  }

  return (
    <Panel title={isDeposit ? "Deposit" : "Withdrawal"}>
      <form onSubmit={submit} className="space-y-4">
        <div className="space-y-1.5">
          <Label htmlFor={`${kind}-amount`}>Amount (USD)</Label>
          <Input
            id={`${kind}-amount`}
            inputMode="decimal"
            placeholder="0.00"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            disabled={disabled}
          />
          {max !== undefined && <p className="text-xs text-muted-foreground">Available: {money(max)}</p>}
        </div>
        <div className="space-y-1.5">
          <Label htmlFor={`${kind}-method`}>Method</Label>
          <Select value={method} onValueChange={setMethod} disabled={disabled}>
            <SelectTrigger id={`${kind}-method`}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {METHODS.map((m) => (
                <SelectItem key={m} value={m}>{m}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        {error && (
          <p role="alert" className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive">
            {error}
          </p>
        )}
        <Button type="submit" className="w-full" variant={isDeposit ? "default" : "outline"} disabled={disabled || request.isPending}>
          {request.isPending ? "Submitting…" : isDeposit ? "Deposit" : "Request withdrawal"}
        </Button>
        <p className="text-xs leading-relaxed text-muted-foreground">
          Simulated request: no payment is taken or sent. Your balance changes only after an administrator
          approves it.
        </p>
      </form>
    </Panel>
  );
}
