import { createFileRoute, Outlet, redirect, Link } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
export const Route = createFileRoute("/_real")({
  ssr: false,
  beforeLoad: async () => { const { data } = await supabase.auth.getUser(); if (!data.user) throw redirect({ to: "/auth" }); return { user: data.user }; },
  head: () => ({ meta: [{ name: "robots", content: "noindex" }] }),
  errorComponent: () => <div className="p-8 text-center">Unable to load your account. <Link to="/auth" className="text-primary underline">Sign in again</Link></div>,
  component: () => <Outlet />,
});
