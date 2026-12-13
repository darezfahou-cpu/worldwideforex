import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { PageTitle, Panel } from "@/components/panel";
import { TransactionsTable } from "@/components/transactions-table";
import { useReviewTransaction } from "@/hooks/use-platform";
import { allProfilesQuery, allTransactionsQuery } from "@/lib/queries";
import { cn } from "@/lib/utils";

type Status = "pending" | "approved" | "rejected";
const STATUSES: Status[] = ["pending", "approved", "rejected"];

export const Route = createFileRoute("/_authenticated/admin/transactions")({
  validateSearch: (s: Record<string, unknown>): { status?: Status } => {
    const v = STATUSES.find((x) => x === s["status"]);
    return v ? { status: v } : {};
  },
  head: () => ({ meta: [{ title: "All transactions — Worldwide Forex Trading Company" }] }),
  component: AdminTransactions,
});

function AdminTransactions() {
  const { status } = Route.useSearch();
  const { data: profiles = [] } = useQuery(allProfilesQuery);
  const { data: txs = [] } = useQuery(allTransactionsQuery);
  const review = useReviewTransaction();
  const rows = status ? txs.filter((t) => t.status === status) : txs;
  const tab = (active: boolean) =>
    cn("rounded-md px-3 py-1.5 text-sm capitalize", active ? "bg-accent text-foreground" : "text-muted-foreground hover:text-foreground");

  return (
    <>
      <PageTitle title="Transaction history" subtitle="Every deposit and withdrawal request on the platform." />
      <Panel
        action={
          <div className="flex flex-wrap gap-1">
            <Link to="/admin/transactions" className={tab(!status)}>All</Link>
            {STATUSES.map((s) => (
              <Link key={s} to="/admin/transactions" search={{ status: s }} className={tab(status === s)}>
                {s}
              </Link>
            ))}
          </div>
        }
      >
        <TransactionsTable
          rows={rows}
          profiles={new Map(profiles.map((p) => [p.id, p]))}
          onReview={(id, approve) => review.mutate({ id, approve })}
          reviewing={review.isPending}
          empty="No transactions match this filter."
        />
      </Panel>
    </>
  );
}
