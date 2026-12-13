import { cn } from "@/lib/utils";

const tones: Record<string, string> = {
  pending: "border-primary/40 bg-primary/10 text-primary",
  approved: "border-success/40 bg-success/10 text-success",
  active: "border-success/40 bg-success/10 text-success",
  open: "border-success/40 bg-success/10 text-success",
  rejected: "border-destructive/40 bg-destructive/10 text-destructive",
  suspended: "border-destructive/40 bg-destructive/10 text-destructive",
  closed: "border-border bg-muted text-muted-foreground",
};

export function StatusBadge({ status }: { status: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-medium capitalize",
        tones[status] ?? tones["closed"],
      )}
    >
      {status}
    </span>
  );
}
