import { describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { simulationProvider } from "@/lib/brokerage.server";

describe("brokerage nullable risk levels", () => {
  it("sends explicit nulls to open a trade without SL/TP", async () => {
    const rpc = vi.fn().mockResolvedValue({ data: "position-id", error: null });
    const db = { rpc } as unknown as SupabaseClient<Database>;
    await expect(simulationProvider(db).open("EUR/USD", "buy", 0.1, null, null)).resolves.toBe("position-id");
    expect(rpc).toHaveBeenCalledWith("brokerage_open", { _symbol: "EUR/USD", _side: "buy", _lots: 0.1, _sl: null, _tp: null });
  });
  it("removes existing risk levels with explicit nulls, not numeric sentinels", async () => {
    const rpc = vi.fn().mockResolvedValue({ error: null });
    const db = { rpc } as unknown as SupabaseClient<Database>;
    await simulationProvider(db).amend("position-id", null, null);
    expect(rpc).toHaveBeenCalledWith("brokerage_amend", { _id: "position-id", _sl: null, _tp: null });
  });
});
