const usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });

export function money(value: number | null | undefined) {
  return usd.format(Number(value ?? 0));
}

export function signedMoney(value: number) {
  return `${value >= 0 ? "+" : "−"}${usd.format(Math.abs(value))}`;
}

export function dateTime(iso: string | null | undefined) {
  if (!iso) return "—";
  return new Date(iso).toLocaleString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}
