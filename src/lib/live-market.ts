export type LiveQuote = { pair: string; price: number; percent_change: number; quoted_at: string; updated_at: string };
export type ChartPoint = { t: number; price: number };
export function permitsCustomerDisplay(category: string) {
  return ["venture", "enterprise", "enterprise+", "enterprise_plus"].includes(category.toLowerCase());
}
export function quoteIsFresh(quote: LiveQuote | undefined, nowSec: number) {
  if (!quote) return false;
  const age = nowSec - new Date(quote.quoted_at).getTime() / 1000;
  return Number.isFinite(quote.price) && quote.price > 0 && age >= -60 && age <= 300;
}
