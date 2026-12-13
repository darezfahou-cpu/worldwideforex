// Sample (not live) market data. The formula mirrors public.sample_price() in the database,
// which is the price actually used when a simulated trade is opened or closed.
export const PAIRS = [
  { symbol: "EUR/USD", name: "Euro / US Dollar", base: 1.085, ph: 0.3, dp: 5 },
  { symbol: "GBP/USD", name: "British Pound / US Dollar", base: 1.27, ph: 1.1, dp: 5 },
  { symbol: "USD/JPY", name: "US Dollar / Japanese Yen", base: 151.2, ph: 2.0, dp: 3 },
  { symbol: "AUD/USD", name: "Australian Dollar / US Dollar", base: 0.655, ph: 2.9, dp: 5 },
  { symbol: "USD/CAD", name: "US Dollar / Canadian Dollar", base: 1.36, ph: 3.7, dp: 5 },
  { symbol: "USD/CHF", name: "US Dollar / Swiss Franc", base: 0.885, ph: 4.6, dp: 5 },
] as const;

export const MARGIN_PER_LOT = 1000;
export const UNITS_PER_LOT = 100000;

function pair(symbol: string) {
  return PAIRS.find((p) => p.symbol === symbol) ?? PAIRS[0];
}

export function samplePrice(symbol: string, tSec: number): number {
  const p = pair(symbol);
  return (
    p.base *
    (1 +
      0.006 * Math.sin(tSec / 5400 + p.ph) +
      0.004 * Math.sin(tSec / 1300 + p.ph * 2) +
      0.002 * Math.sin(tSec / 300 + p.ph * 3) +
      0.0012 * Math.sin(tSec / 83 + p.ph * 4) +
      0.0006 * Math.sin(tSec / 29 + p.ph * 5) +
      0.0003 * Math.sin(tSec / 7 + p.ph * 6))
  );
}

export function formatPrice(symbol: string, value: number): string {
  return value.toFixed(pair(symbol).dp);
}

export function priceSeries(symbol: string, endSec: number, spanSec: number, points = 120) {
  const step = spanSec / (points - 1);
  return Array.from({ length: points }, (_, i) => {
    const t = endSec - spanSec + i * step;
    return { t, price: samplePrice(symbol, t) };
  });
}

/** Profit or loss in USD for a simulated position. */
export function pnlUsd(
  symbol: string,
  side: string,
  lots: number,
  openPrice: number,
  currentPrice: number,
): number {
  let pnl = (currentPrice - openPrice) * lots * UNITS_PER_LOT * (side === "buy" ? 1 : -1);
  if (symbol.startsWith("USD/")) pnl = pnl / currentPrice;
  return Math.round(pnl * 100) / 100;
}
