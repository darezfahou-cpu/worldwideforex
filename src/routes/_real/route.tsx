import { ensureAccount } from "@/lib/account-setup.functions";
import { createFileRoute, Outlet, redirect, Link } from "@tanstack/react-router";
export const Route = createFileRoute("/_real")({
  ssr: false,
  beforeLoad: async ({ context }) => { const user = context.session?.user; if (!user) throw redirect({ to: "/auth" }); await ensureAccount(); return { user }; },
  head: () => ({ meta: [{ name: "robots", content: "noindex" }] }),
  errorComponent: () => <div className="p-8 text-center">Unable to load your account. <Link to="/auth" className="text-primary underline">Sign in again</Link></div>,
  component: () => <Outlet />,
});
