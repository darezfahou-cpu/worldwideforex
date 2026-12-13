import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { PageTitle, Panel, Stat } from "@/components/panel";
import { PositionsTable } from "@/components/positions-table";
import { StatusBadge } from "@/components/status-badge";
import { TransactionsTable } from "@/components/transactions-table";
import { useReviewTransaction } from "@/hooks/use-platform";
import { supabase } from "@/integrations/supabase/client";
import { accountId, summarize } from "@/lib/account";
import { dateTime, money } from "@/lib/format";
import { positionsQuery, profileQuery, transactionsQuery } from "@/lib/queries";

export const Route = createFileRoute("/_authenticated/admin/customers/$id")({
  head: () => ({ meta: [{ title: "Customer profile — Worldwide Forex Trading Company" }] }),
  component: CustomerDetail,
});

function CustomerDetail() {
  const { id } = Route.useParams();
  const queryClient = useQueryClient();
  const { data: profile, isLoading } = useQuery(profileQuery(id));
  const { data: txs = [] } = useQuery(transactionsQuery(id));
  const { data: positions = [] } = useQuery(positionsQuery(id));
  const review = useReviewTransaction();

  const setStatus = useMutation({
    mutationFn: async (status: "active" | "suspended") => {
      const { error } = await supabase.rpc("admin_set_account_status", { _user: id, _status: status });
      if (error) throw error;
      return status;
    },
    onSuccess: (status) => {
      toast.success(status === "active" ? "Account reactivated" : "Account suspended");
      void queryClient.invalidateQueries();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  if (!profile) {
    return (
      <div className="py-16 text-center">
        <p className="text-muted-foreground">{isLoading ? "Loading customer…" : "Customer not found."}</p>
        <Button asChild variant="outline" className="mt-4">
          <Link to="/admin/customers">Back to customers</Link>
        </Button>
      </div>
    );
  }

  const s = summarize(Number(profile.balance), txs, positions);
  const suspended = profile.status === "suspended";

  return (
    <>
      <Link to="/admin/customers" className="text-sm text-muted-foreground hover:text-foreground">
        ← All customers
      </Link>
      <div className="mt-3 flex flex-wrap items-start justify-between gap-3">
        <PageTitle title={profile.full_name || "Unnamed customer"} subtitle={accountId(profile.account_no)} />
        <Button
          variant={suspended ? "default" : "destructive"}
          disabled={setStatus.isPending}
          onClick={() => setStatus.mutate(suspended ? "active" : "suspended")}
        >
          {suspended ? "Reactivate account" : "Suspend account"}
        </Button>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Account balance" value={money(s.balance)} hint="Simulated" tone="gold" />
        <Stat label="Available balance" value={money(s.available)} />
        <Stat label="Total deposits" value={money(s.totalDeposits)} />
        <Stat label="Total withdrawals" value={money(s.totalWithdrawals)} />
      </div>

      <Panel className="mt-5" title="Profile">
        <dl className="grid gap-3 text-sm sm:grid-cols-2">
          <Field label="Email address" value={profile.email} />
          <Field label="Phone number" value={profile.phone || "—"} />
          <Field label="User ID" value={profile.id} />
          <Field label="Registered" value={dateTime(profile.created_at)} />
          <div>
            <dt className="text-xs uppercase tracking-wider text-muted-foreground">Status</dt>
            <dd className="mt-1"><StatusBadge status={profile.status} /></dd>
          </div>
        </dl>
      </Panel>

      <Panel className="mt-5" title="Transactions">
        <TransactionsTable
          rows={txs}
          onReview={(txId, approve) => review.mutate({ id: txId, approve })}
          reviewing={review.isPending}
        />
      </Panel>
      <Panel className="mt-5" title="Positions">
        <PositionsTable rows={positions} empty="This customer has not traded yet." />
      </Panel>
    </>
  );
}

function Field({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs uppercase tracking-wider text-muted-foreground">{label}</dt>
      <dd className="mt-1 break-all font-medium">{value}</dd>
    </div>
  );
}
