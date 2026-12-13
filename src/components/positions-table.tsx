import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { LiveQuote } from "@/lib/live-market";
import { quoteIsFresh } from "@/lib/live-market";
import type { Position } from "@/lib/account";
import { dateTime, signedMoney } from "@/lib/format";
import { formatPrice, pnlUsd, samplePrice } from "@/lib/market";
import { cn } from "@/lib/utils";

export function PositionsTable({
  rows,
  nowSec,
  liveQuotes = [],
  onClose,
  closing = false,
  empty,
}: {
  rows: Position[];
  /** Pass the current time to show a running result for open positions. */
  nowSec?: number;
  liveQuotes?: LiveQuote[];
  onClose?: (id: string) => void;
  closing?: boolean;
  empty: string;
}) {
  if (rows.length === 0) {
    return <p className="px-1 py-8 text-center text-sm text-muted-foreground">{empty}</p>;
  }
  return (
    <div className="overflow-x-auto">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Pair</TableHead>
            <TableHead>Side</TableHead>
            <TableHead className="text-right">Lots</TableHead>
            <TableHead className="text-right">Open</TableHead>
            <TableHead className="text-right">{onClose ? "Current" : "Close"}</TableHead>
            <TableHead className="text-right">Result</TableHead>
            <TableHead>{onClose ? "Opened" : "Date"}</TableHead>
            {onClose && <TableHead />}
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((p) => {
            const isOpen = p.status === "open";
            const q = liveQuotes.find(q => q.pair === p.pair);
            const current = isOpen && nowSec !== undefined
              ? p.price_source === "live" ? (quoteIsFresh(q, nowSec) && q ? Number(q.price) : null) : samplePrice(p.pair, nowSec)
              : p.close_price;
            const result =
              isOpen && current !== null
                ? pnlUsd(p.pair, p.side, Number(p.lots), Number(p.open_price), Number(current))
                : p.pnl;
            return (
              <TableRow key={p.id}>
                <TableCell className="whitespace-nowrap font-medium">{p.pair}<span className="block text-[10px] text-muted-foreground">{p.price_source === "live" ? "Live price · demo" : "Sample price · demo"}</span></TableCell>
                <TableCell>
                  <span className={cn("font-medium uppercase", p.side === "buy" ? "text-success" : "text-destructive")}>
                    {p.side}
                  </span>
                </TableCell>
                <TableCell className="tnum text-right">{Number(p.lots).toFixed(2)}</TableCell>
                <TableCell className="tnum text-right">{formatPrice(p.pair, Number(p.open_price))}</TableCell>
                <TableCell className="tnum text-right">
                  {current === null ? "—" : formatPrice(p.pair, Number(current))}
                </TableCell>
                <TableCell
                  className={cn(
                    "tnum whitespace-nowrap text-right font-medium",
                    result === null ? "" : Number(result) >= 0 ? "text-success" : "text-destructive",
                  )}
                >
                  {result === null ? "—" : signedMoney(Number(result))}
                </TableCell>
                <TableCell className="whitespace-nowrap text-muted-foreground">
                  {dateTime(isOpen ? p.opened_at : p.closed_at)}
                </TableCell>
                {onClose && (
                  <TableCell className="text-right">
                    <Button size="sm" variant="outline" disabled={closing} onClick={() => onClose(p.id)}>
                      Close
                    </Button>
                  </TableCell>
                )}
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </div>
  );
}
