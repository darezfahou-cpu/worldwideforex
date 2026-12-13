import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { snapshotSchema } from "./brokerage";
import type { BrokerageSnapshot } from "./brokerage";

// The authenticated provider boundary keeps simulation separate from the screen.
// A future broker adapter must reconcile external fills and retain this ownership boundary.
export interface MarketProvider {
  snapshot(symbol: string, timeframe: number, page: number): Promise<BrokerageSnapshot>;
}
export interface ExecutionProvider {
  activate(): Promise<string>;
  fund(type: string, amount: number): Promise<string>;
  open(symbol: string, side: string, lots: number, sl: number | null, tp: number | null): Promise<string>;
  close(id: string): Promise<void>;
  amend(id: string, sl: number | null, tp: number | null): Promise<void>;
  setSpread(symbol: string, pips: number): Promise<void>;
}
// PostgreSQL accepts NULL risk levels; generated RPC types omit argument nullability.
// Preserve explicit NULL to remove SL/TP rather than inventing a numeric sentinel.
export function simulationProvider(db: SupabaseClient<Database>): MarketProvider & ExecutionProvider {
  return {
    async snapshot(symbol, timeframe, page) {
      const { data, error } = await db.rpc("brokerage_snapshot", { _symbol: symbol, _timeframe: timeframe, _page: page });
      if (error) throw new Error(error.message);
      return snapshotSchema.parse(data);
    },
    async activate() { const { data, error } = await db.rpc("brokerage_activate"); if (error) throw new Error(error.message); return data; },
    async fund(type, amount) { const { data, error } = await db.rpc("brokerage_fund", { _type: type, _amount: amount }); if (error) throw new Error(error.message); return data; },
    async open(symbol, side, lots, sl, tp) { const { data, error } = await db.rpc("brokerage_open", { _symbol: symbol, _side: side, _lots: lots, _sl: sl, _tp: tp } as Database["public"]["Functions"]["brokerage_open"]["Args"]); if (error) throw new Error(error.message); return data; },
    async close(id) { const { error } = await db.rpc("brokerage_close", { _id: id }); if (error) throw new Error(error.message); },
    async amend(id, sl, tp) { const { error } = await db.rpc("brokerage_amend", { _id: id, _sl: sl, _tp: tp } as Database["public"]["Functions"]["brokerage_amend"]["Args"]); if (error) throw new Error(error.message); },
    async setSpread(symbol, pips) { const { error } = await db.rpc("brokerage_set_spread", { _symbol: symbol, _pips: pips }); if (error) throw new Error(error.message); },
  };
}
