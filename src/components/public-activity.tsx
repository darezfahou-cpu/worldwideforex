import { useWebsite } from "@/components/website-provider";
import { useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Bell, UserRound, ArrowUpRight, CandlestickChart } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { dateTime } from "@/lib/format";

export function PublicActivity() {
  const {notifications}=useWebsite();
  const queryClient = useQueryClient();
  const { data = [], isLoading, isError } = useQuery({
    queryKey: ["public-activity"],
    queryFn: async () => {
      const { data, error } = await supabase.from("activity_feed").select("id,kind,who,message,created_at").order("created_at", { ascending: false }).limit(12);
      if (error) throw error;
      return data;
    },
    refetchInterval: 30000,
  });
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const channel = supabase.channel(`activity-${crypto.randomUUID()}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "activity_feed" }, () => {
        clearTimeout(timer);
        timer = setTimeout(() => void queryClient.invalidateQueries({ queryKey: ["public-activity"] }), 300);
      }).subscribe();
    return () => { clearTimeout(timer); void supabase.removeChannel(channel); };
  }, [queryClient]);
  if (!notifications) return null;
  return (
    <section className="border-t bg-card/40">
      <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
        <p className="text-xs font-semibold uppercase tracking-[0.25em] text-primary">Platform activity</p>
        <h2 className="mt-3 text-3xl font-semibold">Recent customer activity</h2>
        <p className="mt-2 text-sm text-muted-foreground">Actual activity on demo accounts. Names are hidden for privacy. All trades and withdrawals are simulated.</p>
        <div className="mt-6 grid gap-3 md:grid-cols-2 lg:grid-cols-3" aria-live="polite">
          {data.map(a => {
            const Icon = a.kind === "customer" ? UserRound : a.kind === "trade" ? CandlestickChart : a.kind === "withdrawal" ? ArrowUpRight : Bell;
            return <article key={a.id} className="flex gap-3 rounded-xl border bg-card p-4">
              <Icon className="mt-1 size-5 shrink-0 text-primary" />
              <div className="min-w-0"><p className="text-sm"><span className="font-semibold">{a.who}</span> {a.message}</p><p className="mt-1 text-xs text-muted-foreground">{dateTime(a.created_at)}</p></div>
            </article>;
          })}
        </div>
        {data.length === 0 && <p className="mt-6 rounded-xl border bg-card p-5 text-sm text-muted-foreground">{isLoading ? "Loading activity…" : isError ? "Activity is temporarily unavailable." : "No activity to display yet. New customers, demo trades and withdrawal updates will appear here."}</p>}
      </div>
    </section>
  );
}
