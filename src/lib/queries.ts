import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

// All reads go through the signed-in browser client, so row-level security decides what comes back:
// customers get only their own rows, administrators get everything.

export const profileQuery = (userId: string) =>
  queryOptions({
    queryKey: ["profile", userId],
    queryFn: async () => {
      const { data, error } = await supabase.from("profiles").select("*").eq("id", userId).maybeSingle();
      if (error) throw error;
      return data;
    },
  });

export const isAdminQuery = (userId: string) =>
  queryOptions({
    queryKey: ["is-admin", userId],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("has_role", { _user_id: userId, _role: "admin" });
      if (error) throw error;
      return data === true;
    },
  });

export const transactionsQuery = (userId: string) =>
  queryOptions({
    queryKey: ["transactions", userId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("transactions")
        .select("*")
        .eq("user_id", userId)
        .order("created_at", { ascending: false })
        .limit(500);
      if (error) throw error;
      return data;
    },
  });

export const positionsQuery = (userId: string) =>
  queryOptions({
    queryKey: ["positions", userId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("positions")
        .select("*")
        .eq("user_id", userId)
        .order("opened_at", { ascending: false })
        .limit(500);
      if (error) throw error;
      return data;
    },
  });

export const allProfilesQuery = queryOptions({
  queryKey: ["admin", "profiles"],
  queryFn: async () => {
    const { data, error } = await supabase
      .from("profiles")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(1000);
    if (error) throw error;
    return data;
  },
});

export const allTransactionsQuery = queryOptions({
  queryKey: ["admin", "transactions"],
  queryFn: async () => {
    const { data, error } = await supabase
      .from("transactions")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(1000);
    if (error) throw error;
    return data;
  },
});

export const allPositionsQuery = queryOptions({
  queryKey: ["admin", "positions"],
  queryFn: async () => {
    const { data, error } = await supabase
      .from("positions")
      .select("*")
      .order("opened_at", { ascending: false })
      .limit(200);
    if (error) throw error;
    return data;
  },
});
