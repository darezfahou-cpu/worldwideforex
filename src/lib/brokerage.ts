import { z } from "zod";

export const INSTRUMENTS = ["EUR/USD", "GBP/USD", "USD/JPY", "AUD/USD", "USD/CAD", "USD/CHF"] as const;
export const chartInput = z.object({ symbol: z.enum(INSTRUMENTS), timeframe: z.number().refine(v => [60, 300, 900, 3600].includes(v)), page: z.number().int().min(0).max(100000) });
const optionalPrice = z.number().finite().positive().nullable();
export const orderInput = z.object({ symbol: z.enum(INSTRUMENTS), side: z.enum(["buy", "sell"]), lots: z.number().finite().min(0.01).max(10).refine(v => Math.abs(v * 100 - Math.round(v * 100)) < 1e-8), sl: optionalPrice, tp: optionalPrice });
export const fundInput = z.object({ type: z.enum(["deposit", "withdrawal"]), amount: z.number().finite().min(0.01).max(1000000).refine(v => Math.abs(v * 100 - Math.round(v * 100)) < 1e-8) });
export const amendInput = z.object({ id: z.string().uuid(), sl: optionalPrice, tp: optionalPrice });
export const spreadInput = z.object({ symbol: z.enum(INSTRUMENTS), pips: z.number().finite().min(0.1).max(50) });
export const candleSchema = z.object({ time: z.number(), open: z.number(), high: z.number(), low: z.number(), close: z.number() });
export type Candle = z.infer<typeof candleSchema>;
const instrumentSchema = z.object({ symbol: z.string(), name: z.string(), reference_price: z.number(), pip_size: z.number(), decimals: z.number(), spread_pips: z.number(), reference_note: z.string(), mid: z.number(), bid: z.number(), ask: z.number() });
export type Instrument = z.infer<typeof instrumentSchema>;
const positionSchema = z.object({ id: z.string(), symbol: z.string(), side: z.enum(["buy", "sell"]), lots: z.number(), open_price: z.number(), close_price: z.number().nullable(), stop_loss: z.number().nullable(), take_profit: z.number().nullable(), margin: z.number(), pnl: z.number().nullable(), status: z.string(), close_reason: z.string().nullable(), opened_at: z.string(), closed_at: z.string().nullable(), spread_pips: z.number(), floating_pnl: z.number().optional(), current_price: z.number().optional() });
export type BrokeragePosition = z.infer<typeof positionSchema>;
export const snapshotSchema = z.object({
  account: z.object({ id: z.string(), user_id: z.string(), balance: z.number(), currency: z.string(), leverage: z.number(), created_at: z.string(), execution_source: z.string() }).nullable(),
  ready: z.boolean(), server_time: z.number(), floating: z.number(), used_margin: z.number(), equity: z.number(), free_margin: z.number(), instruments: z.array(instrumentSchema), candles: z.array(candleSchema), open_positions: z.array(positionSchema), closed_positions: z.array(positionSchema), closed_count: z.number(), transaction_count: z.number(), order_count: z.number(),
  transactions: z.array(z.object({ id: z.string(), type: z.string(), amount: z.number(), balance_after: z.number(), note: z.string(), created_at: z.string() })),
  orders: z.array(z.object({ id: z.string(), kind: z.string(), status: z.string(), fill_price: z.number(), position_id: z.string(), created_at: z.string() })),
});
export type BrokerageSnapshot = z.infer<typeof snapshotSchema>;
export const priceText = (instrument: Pick<Instrument, "decimals"> | undefined, price: number) => price.toFixed(instrument?.decimals ?? 5);
export function requiredMargin(symbol: string, lots: number, entry: number, leverage: number) {
  return Math.round(lots * 100000 * (symbol.startsWith("USD/") ? 1 : entry) / leverage * 100) / 100;
}
export function riskError(side: "buy" | "sell", entry: number, exit: number, sl: number | null, tp: number | null) {
  if (sl !== null && (!Number.isFinite(sl) || sl <= 0 || (side === "buy" ? sl >= exit : sl <= exit))) return "Stop Loss must be beyond the current closing quote in the loss direction.";
  if (tp !== null && (!Number.isFinite(tp) || tp <= 0 || (side === "buy" ? tp <= entry : tp >= entry))) return "Take Profit must be beyond the entry price in the profit direction.";
  return null;
}
export function withdrawalLimit(balance: number, equity: number, usedMargin: number) {
  return Math.max(0, Math.min(balance, equity - usedMargin));
}
