import { cn } from "@/lib/utils";

/** Static SVG line chart; safe to render on the server because it takes fixed values. */
export function Sparkline({
  values,
  className,
  fill = true,
}: {
  values: number[];
  className?: string;
  fill?: boolean;
}) {
  const w = 300;
  const h = 100;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const range = max - min || 1;
  const pts = values.map((v, i) => {
    const x = (i / Math.max(values.length - 1, 1)) * w;
    const y = h - 6 - ((v - min) / range) * (h - 12);
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  });
  const line = `M${pts.join(" L")}`;
  return (
    <svg viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" className={cn("h-24 w-full", className)} aria-hidden="true">
      {fill && <path d={`${line} L${w},${h} L0,${h} Z`} className="fill-primary/15" />}
      <path d={line} fill="none" className="stroke-primary" strokeWidth="2" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}
