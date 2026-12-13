import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { PageTitle, Panel } from "@/components/panel";
import { StatusBadge } from "@/components/status-badge";
import { accountId } from "@/lib/account";
import { dateTime, money } from "@/lib/format";
import { allProfilesQuery } from "@/lib/queries";

export const Route = createFileRoute("/_authenticated/admin/customers/")({
  validateSearch: (s: Record<string, unknown>): { q?: string } =>
    typeof s["q"] === "string" && s["q"] !== "" ? { q: s["q"].slice(0, 100) } : {},
  head: () => ({ meta: [{ title: "Customers — Worldwide Forex Trading Company" }] }),
  component: Customers,
});

function Customers() {
  const { q = "" } = Route.useSearch();
  const navigate = Route.useNavigate();
  const { data: profiles = [], isLoading } = useQuery(allProfilesQuery);
  const needle = q.trim().toLowerCase();
  const rows = needle
    ? profiles.filter((p) =>
        [p.full_name, p.email, p.id, accountId(p.account_no)].some((v) => v.toLowerCase().includes(needle)),
      )
    : profiles;

  return (
    <>
      <PageTitle title="Customers" subtitle={`${profiles.length} registered`} />
      <Panel>
        <div className="relative mb-4">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            aria-label="Search customers"
            placeholder="Search by name, email or user ID"
            className="pl-9"
            value={q}
            onChange={(e) =>
              void navigate({ to: ".", search: e.target.value ? { q: e.target.value } : {}, replace: true })
            }
          />
        </div>
        {rows.length === 0 ? (
          <p className="py-8 text-center text-sm text-muted-foreground">
            {isLoading ? "Loading customers…" : "No customers match your search."}
          </p>
        ) : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Customer</TableHead>
                  <TableHead>Account ID</TableHead>
                  <TableHead className="text-right">Balance</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Registered</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((p) => (
                  <TableRow key={p.id}>
                    <TableCell className="whitespace-nowrap">
                      <Link
                        to="/admin/customers/$id"
                        params={{ id: p.id }}
                        className="font-medium underline-offset-4 hover:underline"
                      >
                        {p.full_name || "Unnamed customer"}
                      </Link>
                      <span className="block text-xs text-muted-foreground">{p.email}</span>
                    </TableCell>
                    <TableCell className="whitespace-nowrap">{accountId(p.account_no)}</TableCell>
                    <TableCell className="tnum whitespace-nowrap text-right font-medium">{money(p.balance)}</TableCell>
                    <TableCell><StatusBadge status={p.status} /></TableCell>
                    <TableCell className="whitespace-nowrap text-muted-foreground">{dateTime(p.created_at)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </Panel>
    </>
  );
}
