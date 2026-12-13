import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { PAIRS } from "./market";

export const getMarket = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async () => {
    const { readMarket } = await import("./live-market.server");
    return readMarket();
  });

export const getMarketChart = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator(z.object({ pair: z.string().refine(p => PAIRS.some(x => x.symbol === p)), span: z.number().refine(s => [900, 3600, 14400, 86400].includes(s)) }))
  .handler(async ({ data }) => {
    const { readChart } = await import("./live-market.server");
    return readChart(data.pair, data.span);
  });
