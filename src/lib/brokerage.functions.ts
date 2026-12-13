import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { chartInput, orderInput, fundInput, amendInput, spreadInput } from "./brokerage";

export const getBrokerage = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth]).inputValidator(chartInput).handler(async ({ data, context }) => {
  const { simulationProvider } = await import("./brokerage.server");
  return simulationProvider(context.supabase).snapshot(data.symbol, data.timeframe, data.page);
});
export const activateBrokerage = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  const { simulationProvider } = await import("./brokerage.server"); return simulationProvider(context.supabase).activate();
});
export const fundBrokerage = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth]).inputValidator(fundInput).handler(async ({ data, context }) => {
  const { simulationProvider } = await import("./brokerage.server"); return simulationProvider(context.supabase).fund(data.type, data.amount);
});
export const openBrokerage = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth]).inputValidator(orderInput).handler(async ({ data, context }) => {
  const { simulationProvider } = await import("./brokerage.server"); return simulationProvider(context.supabase).open(data.symbol, data.side, data.lots, data.sl, data.tp);
});
export const closeBrokerage = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth]).inputValidator(z.object({ id: z.string().uuid() })).handler(async ({ data, context }) => {
  const { simulationProvider } = await import("./brokerage.server"); return simulationProvider(context.supabase).close(data.id);
});
export const amendBrokerage = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth]).inputValidator(amendInput).handler(async ({ data, context }) => {
  const { simulationProvider } = await import("./brokerage.server"); return simulationProvider(context.supabase).amend(data.id, data.sl, data.tp);
});
export const configureSpread = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth]).inputValidator(spreadInput).handler(async ({ data, context }) => {
  const { simulationProvider } = await import("./brokerage.server"); return simulationProvider(context.supabase).setSpread(data.symbol, data.pips);
});
