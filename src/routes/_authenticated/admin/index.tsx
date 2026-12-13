import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { PageTitle, Panel, Stat } from "@/components/panel";
import { TransactionsTable } from "@/components/transactions-table";
import { useReviewTransaction } from "@/hooks/use-platform";
import { dateTime, money } from "@/lib/format";
import { allPositionsQuery, allProfilesQuery, allTransactionsQuery } from "@/lib/queries";

export const Route = createFileRoute("/_authenticated/admin/")({
  head: () => ({ meta: [{ title: "Admin overview — Worldwide Forex Trading Company" }] }),
  component: AdminOverview,
});

function AdminOverview() {
  const { data: profiles = [] } = useQuery(allProfilesQuery);
  const { data: txs = [] } = useQuery(allTransactionsQuery);
  const { data: positions = [] } = useQuery(allPositionsQuery);
  const review = useReviewTransaction();
  const byId = new Map(profiles.map((p) => [p.id, p]));
  const name = (id: string) => byId.get(id)?.full_name || byId.get(id)?.email || "Customer";

  const pending = txs.filter((t) => t.status === "pending");
  const pendingDeposits = pending.filter((t) => t.type === "deposit");
  const pendingWithdrawals = pending.filter((t) => t.type === "withdrawal");
  const onReview = (id: string, approve: boolean) => review.mutate({ id, approve });

  const activity = [
    ...profiles.map((p) => ({ id: `p${p.id}`, at: p.created_at, text: `${p.full_name || p.email} registered` })),
    ...txs.map((t) => ({
      id: `t${t.id}`,
      at: t.reviewed_at ?? t.created_at,
      text: `${name(t.user_id)}: ${t.type} of ${money(t.amount)} — ${t.status}`,
    })),
    ...positions.map((p) => ({
      id: `o${p.id}`,
      at: p.closed_at ?? p.opened_at,
      text: `${name(p.user_id)}: ${p.status === "closed" ? "closed" : "opened"} ${p.side} ${Number(p.lots).toFixed(2)} lots ${p.pair}`,
    })),
  ]
    .sort((a, b) => b.at.localeCompare(a.at))
    .slice(0, 15);

  return (
    <>
      <PageTitle title="Platform overview" subtitle="Customers, pending requests and recent activity." />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Customers" value={String(profiles.length)} />
        <Stat
          label="Total balances"
          value={money(profiles.reduce((a, p) => a + Number(p.balance), 0))}
          hint="Simulated"
          tone="gold"
        />
        <Stat label="Pending deposits" value={String(pendingDeposits.length)} />
        <Stat label="Pending withdrawals" value={String(pendingWithdrawals.length)} />
      </div>

      <Panel className="mt-5" title="Deposit requests to review">
        <TransactionsTable
          rows={pendingDeposits}
          profiles={byId}
          onReview={onReview}
          reviewing={review.isPending}
          empty="No deposit requests are waiting."
        />
      </Panel>
      <Panel className="mt-5" title="Withdrawal requests to review">
        <TransactionsTable
          rows={pendingWithdrawals}
          profiles={byId}
          onReview={onReview}
          reviewing={review.isPending}
          empty="No withdrawal requests are waiting."
        />
      </Panel>

      <Panel className="mt-5" title="Platform activity">
        {activity.length === 0 ? (
          <p className="py-8 text-center text-sm text-muted-foreground">No activity yet.</p>
        ) : (
          <ul className="divide-y">
            {activity.map((a) => (
              <li key={a.id} className="grid gap-1 py-2.5 text-sm sm:grid-cols-[minmax(0,1fr)_auto] sm:gap-3">
                <span className="min-w-0">{a.text}</span>
                <span className="text-xs text-muted-foreground">{dateTime(a.at)}</span>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </>
  );
}
