import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";

/** The signed-in user for public pages (header buttons). Protected pages get the user from the route. */
export function useSessionUser() {
  return useQuery({
    queryKey: ["session-user"],
    queryFn: async () => (await supabase.auth.getSession()).data.session?.user ?? null,
    staleTime: Infinity,
  });
}

/** Current time in seconds, refreshed on an interval, to drive the sample price feed. */
export function useNowSec(intervalMs = 1000) {
  const [now, setNow] = useState(() => Date.now() / 1000);
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now() / 1000), intervalMs);
    return () => clearInterval(id);
  }, [intervalMs]);
  return now;
}

export function useReviewTransaction() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: { id: string; approve: boolean }) => {
      const { error } = await supabase.rpc("admin_review_transaction", {
        _id: input.id,
        _approve: input.approve,
      });
      if (error) throw error;
      return input.approve;
    },
    onSuccess: (approved) => {
      toast.success(approved ? "Transaction approved" : "Transaction rejected");
      void queryClient.invalidateQueries();
    },
    onError: (e: Error) => toast.error(e.message),
  });
}
