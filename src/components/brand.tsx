import { Link } from "@tanstack/react-router";
import { useWebsite } from "@/components/website-provider";
import { cn } from "@/lib/utils";

export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={cn("size-9 shrink-0", className)} aria-hidden="true">
      <rect width="64" height="64" rx="14" className="fill-secondary" />
      <circle cx="32" cy="32" r="19" fill="none" className="stroke-primary" strokeWidth="2.5" />
      <ellipse cx="32" cy="32" rx="8.5" ry="19" fill="none" className="stroke-primary" strokeWidth="1.6" opacity=".55" />
      <path
        d="M14 38l10-9 7 6 9-12 10 7"
        fill="none"
        className="stroke-foreground"
        strokeWidth="3.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function Logo({ compact = false }: { compact?: boolean }) {
  const {content}=useWebsite();
  return (
    <Link to="/" className="flex min-w-0 items-center gap-2.5">
      {content.logo_url ? <img src={content.logo_url} alt="" width={36} height={36} className="size-9 shrink-0 object-contain" /> : <LogoMark />}
      <span className="min-w-0 leading-tight">
        <span className="block truncate font-display text-base font-semibold text-foreground">
          {content.brand || "Worldwide Forex"}
        </span>
        {!compact && (
          <span className="block truncate text-[10px] font-medium uppercase tracking-[0.22em] text-primary">
            {content.tagline || "Trading Company"}
          </span>
        )}
      </span>
    </Link>
  );
}

export function SimulatedNote({ children, className }: { children?: React.ReactNode; className?: string }) {
  return (
    <p
      className={cn(
        "rounded-md border border-primary/30 bg-primary/10 px-3 py-2 text-xs leading-relaxed text-foreground",
        className,
      )}
    >
      <span className="font-semibold text-primary">Simulated account. </span>
      {children ??
        "Balances, transactions and trades shown here are for demonstration only and are not real money or investment returns."}
    </p>
  );
}

export function SampleDataBadge() {
  return (
    <span className="inline-flex items-center rounded-full border border-primary/40 bg-primary/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-primary">
      Sample data — not live
    </span>
  );
}
