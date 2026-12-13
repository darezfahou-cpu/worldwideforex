import { describe, expect, it } from "vitest";
import { summarize } from "@/lib/account";
import { pnlUsd } from "@/lib/market";

describe("account figures", () => {
  it("available balance excludes pending withdrawals and margin of open positions", () => {
    const s = summarize(
      10000,
      [
        { type: "deposit", status: "approved", amount: 10000 },
        { type: "deposit", status: "pending", amount: 500 },
        { type: "withdrawal", status: "pending", amount: 2000 },
        { type: "withdrawal", status: "rejected", amount: 900 },
      ],
      [
        { status: "open", lots: 0.5, pnl: null },
        { status: "closed", lots: 1, pnl: -40 },
      ],
    );
    expect(s.available).toBe(10000 - 2000 - 500);
    expect(s.totalDeposits).toBe(10000);
    expect(s.totalWithdrawals).toBe(0);
    expect(s.realizedPnl).toBe(-40);
  });
});

describe("simulated trade result", () => {
  it("a buy gains when the price rises and a sell loses", () => {
    expect(pnlUsd("EUR/USD", "buy", 1, 1.08, 1.081)).toBe(100);
    expect(pnlUsd("EUR/USD", "sell", 1, 1.08, 1.081)).toBe(-100);
  });

  it("converts USD-base pairs back to dollars", () => {
    expect(pnlUsd("USD/JPY", "buy", 1, 150, 151)).toBe(662.25);
  });
});

describe("live price display rights", () => {
  it("keeps Basic and personal plans off the customer-facing live feed", async () => {
    const { permitsCustomerDisplay } = await import("@/lib/live-market");
    expect(permitsCustomerDisplay("basic")).toBe(false);
    expect(permitsCustomerDisplay("pro")).toBe(false);
    expect(permitsCustomerDisplay("venture")).toBe(true);
  });
  it("refuses a live quote older than five minutes", async () => {
    const { quoteIsFresh } = await import("@/lib/live-market");
    const quote = { pair: "EUR/USD", price: 1.08, percent_change: 0, quoted_at: "2026-12-10T01:00:00Z", updated_at: "2026-12-10T01:00:00Z" };
    expect(quoteIsFresh(quote, Date.parse("2026-12-10T01:04:59Z") / 1000)).toBe(true);
    expect(quoteIsFresh(quote, Date.parse("2026-12-10T01:05:01Z") / 1000)).toBe(false);
  });
});
