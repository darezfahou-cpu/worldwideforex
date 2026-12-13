import type { Tables } from "@/integrations/supabase/types";
import { MARGIN_PER_LOT } from "./market";

export type Profile = Tables<"profiles">;
export type Transaction = Tables<"transactions">;
export type Position = Tables<"positions">;

type TxLike = Pick<Transaction, "type" | "status" | "amount">;
type PosLike = Pick<Position, "status" | "lots" | "pnl">;

/** Account figures. Available balance = balance − pending withdrawals − margin held by open positions. */
export function summarize(balance: number, txs: TxLike[], positions: PosLike[]) {
  const sum = (rows: TxLike[]) => rows.reduce((a, t) => a + Number(t.amount), 0);
  const pendingWithdrawals = sum(txs.filter((t) => t.type === "withdrawal" && t.status === "pending"));
  const open = positions.filter((p) => p.status === "open");
  const usedMargin = open.reduce((a, p) => a + Number(p.lots) * MARGIN_PER_LOT, 0);
  return {
    balance,
    pendingWithdrawals,
    usedMargin,
    available: balance - pendingWithdrawals - usedMargin,
    totalDeposits: sum(txs.filter((t) => t.type === "deposit" && t.status === "approved")),
    totalWithdrawals: sum(txs.filter((t) => t.type === "withdrawal" && t.status === "approved")),
    openCount: open.length,
    realizedPnl: positions
      .filter((p) => p.status === "closed")
      .reduce((a, p) => a + Number(p.pnl ?? 0), 0),
  };
}

export function accountId(accountNo: number) {
  return `WFX-${accountNo}`;
}
