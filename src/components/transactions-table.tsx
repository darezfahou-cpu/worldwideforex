import { Link } from "@tanstack/react-router";
import { ArrowDownLeft, ArrowUpRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { StatusBadge } from "@/components/status-badge";
import type { Profile, Transaction } from "@/lib/account";
import { dateTime, money } from "@/lib/format";

export function TransactionsTable({
  rows,
  profiles,
  onReview,
  reviewing = false,
  empty = "No transactions yet.",
}: {
  rows: Transaction[];
  /** Admin views pass customers so each row names its owner. */
  profiles?: Map<string, Profile>;
  onReview?: (id: string, approve: boolean) => void;
  reviewing?: boolean;
  empty?: string;
}) {
  if (rows.length === 0) {
    return <p className="px-1 py-8 text-center text-sm text-muted-foreground">{empty}</p>;
  }
  return (
    <div className="overflow-x-auto">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Type</TableHead>
            {profiles && <TableHead>Customer</TableHead>}
            <TableHead className="text-right">Amount</TableHead>
            <TableHead>Method</TableHead>
            <TableHead>Status</TableHead>
            <TableHead>Date</TableHead>
            {onReview && <TableHead className="text-right">Review</TableHead>}
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((t) => {
            const owner = profiles?.get(t.user_id);
            return (
              <TableRow key={t.id}>
                <TableCell className="whitespace-nowrap">
                  <span className="inline-flex items-center gap-1.5 font-medium capitalize">
                    {t.type === "deposit" ? (
                      <ArrowDownLeft className="size-4 text-success" />
                    ) : (
                      <ArrowUpRight className="size-4 text-primary" />
                    )}
                    {t.type}
                  </span>
                  {t.note && <span className="block text-xs text-muted-foreground">{t.note}</span>}
                </TableCell>
                {profiles && (
                  <TableCell className="whitespace-nowrap">
                    <Link
                      to="/admin/customers/$id"
                      params={{ id: t.user_id }}
                      className="font-medium text-foreground underline-offset-4 hover:underline"
                    >
                      {owner?.full_name || owner?.email || "Customer"}
                    </Link>
                  </TableCell>
                )}
                <TableCell className="tnum whitespace-nowrap text-right font-medium">{money(t.amount)}</TableCell>
                <TableCell className="whitespace-nowrap text-muted-foreground">{t.method || "—"}</TableCell>
                <TableCell>
                  <StatusBadge status={t.status} />
                </TableCell>
                <TableCell className="whitespace-nowrap text-muted-foreground">{dateTime(t.created_at)}</TableCell>
                {onReview && (
                  <TableCell className="text-right">
                    {t.status === "pending" ? (
                      <span className="inline-flex gap-2">
                        <Button size="sm" disabled={reviewing} onClick={() => onReview(t.id, true)}>
                          Approve
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={reviewing}
                          onClick={() => onReview(t.id, false)}
                        >
                          Reject
                        </Button>
                      </span>
                    ) : (
                      <span className="text-xs text-muted-foreground">{dateTime(t.reviewed_at)}</span>
                    )}
                  </TableCell>
                )}
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </div>
  );
}
