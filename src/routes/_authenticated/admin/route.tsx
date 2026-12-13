import { createFileRoute, Link, Outlet, redirect } from "@tanstack/react-router";
import { isAdminQuery } from "@/lib/queries";

// Administrator area. The page gate is a convenience: the database itself only returns other
// customers' rows, and only runs review actions, for accounts holding the admin role.
export const Route = createFileRoute("/_authenticated/admin")({
  beforeLoad: async ({ context }) => {
    const isAdmin = await context.queryClient.fetchQuery(isAdminQuery(context.user.id));
    if (!isAdmin) throw redirect({ to: "/dashboard" });
  },
  component: AdminLayout,
});

const tabs = [
  { to: "/admin", label: "Overview", exact: true },
  { to: "/admin/customers", label: "Customers", exact: false },
  { to: "/admin/transactions", label: "Transactions", exact: false },
  { to: "/admin/control", label: "Super Admin", exact: false },
] as const;

function AdminLayout() {
  return (
    <>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs font-semibold uppercase tracking-[0.25em] text-primary">Administrator</p>
        <nav className="flex max-w-full gap-1 overflow-x-auto rounded-lg bg-muted p-1" aria-label="Admin">
          {tabs.map((t) => (
            <Link
              key={t.to}
              to={t.to}
              activeOptions={{ exact: t.exact }}
              className="flex min-h-11 shrink-0 items-center rounded-md px-3 py-1.5 text-sm text-muted-foreground data-[status=active]:bg-background data-[status=active]:text-foreground"
            >
              {t.label}
            </Link>
          ))}
        </nav>
      </div>
      <Outlet />
    </>
  );
}
