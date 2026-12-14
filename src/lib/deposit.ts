export const DEPOSIT_COUNTDOWN_MS = 30 * 60 * 1000;

export function parseDepositAmount(value: unknown): number | null {
  const amount = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(amount) || amount <= 0 || amount > 1_000_000) return null;
  if (Math.abs(amount * 100 - Math.round(amount * 100)) > 1e-8) return null;
  return amount;
}

export function depositDeadline(now: number): number {
  return now + DEPOSIT_COUNTDOWN_MS;
}

export function countdownText(remainingMs: number): string {
  const totalSeconds = Math.max(0, Math.ceil(remainingMs / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}
