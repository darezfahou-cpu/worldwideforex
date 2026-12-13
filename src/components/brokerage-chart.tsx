import { useEffect, useRef, useState } from "react";
import type { PointerEvent as ReactPointerEvent } from "react";
import { Button } from "@/components/ui/button";
import type { Candle, Instrument } from "@/lib/brokerage";
import { priceText } from "@/lib/brokerage";

export function BrokerageChart({ candles, instrument }: { candles: Candle[]; instrument: Instrument | undefined }) {
  const surface = useRef<SVGSVGElement>(null);
  const [view, setView] = useState({ count: 60, offset: 0 });
  const viewRef = useRef(view);
  viewRef.current = view;
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const gesture = useRef({ distance: 0, x: 0 });
  function zoom(factor: number, anchor: number) {
    setView(v => { const count = Math.max(15, Math.min(100, v.count * factor)); return { count, offset: Math.max(0, Math.min(100-count, v.offset + (v.count-count)*(1-anchor))) }; });
  }
  useEffect(() => {
    const svg = surface.current;
    if (!svg) return;
    const wheel = (e: WheelEvent) => { e.preventDefault(); const box = svg.getBoundingClientRect(); const dy = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? box.height : 1); zoom(Math.exp(Math.max(-200,Math.min(200,dy))*0.0015), Math.max(0,Math.min(1,(e.clientX-box.left)/box.width))); };
    svg.addEventListener("wheel", wheel, { passive: false });
    return () => svg.removeEventListener("wheel", wheel);
  }, []);
  function pointer(e: ReactPointerEvent<SVGSVGElement>) {
    if (!pointers.current.has(e.pointerId)) return;
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const points = Array.from(pointers.current.values());
    const a = points[0], b = points[1];
    if (!a) return;
    if (b) {
      const distance = Math.hypot(b.x-a.x,b.y-a.y);
      if (gesture.current.distance) { const box = e.currentTarget.getBoundingClientRect(); zoom(gesture.current.distance / Math.max(1,distance), ((a.x+b.x)/2-box.left)/box.width); }
      gesture.current.distance = distance;
    } else {
      const dx = a.x-gesture.current.x;
      setView(v => ({ ...v, offset: Math.max(0,Math.min(100-v.count,v.offset+dx/e.currentTarget.getBoundingClientRect().width*v.count)) }));
    }
    gesture.current.x = a.x;
  }
  const count = Math.round(view.count), end = Math.max(count,candles.length-Math.round(view.offset));
  const visible = candles.slice(Math.max(0,end-count),end);
  const low = Math.min(...visible.map(c => c.low)), high = Math.max(...visible.map(c => c.high));
  const padding = Math.max((high-low)*0.12, (instrument?.pip_size ?? 0.0001)*2);
  const bottom = low-padding, top = high+padding;
  const y = (price: number) => 310-(price-bottom)/(top-bottom)*290;
  const dx = 800/Math.max(1,visible.length);
  return <div className="min-w-0">
    <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
      <p className="text-xs text-muted-foreground">Candlesticks · scroll / pinch to zoom · drag to pan</p>
      <div className="flex gap-1"><Button variant="outline" size="sm" aria-label="Zoom chart in" onClick={() => zoom(0.85,0.5)}>+</Button><Button variant="outline" size="sm" aria-label="Zoom chart out" onClick={() => zoom(1.15,0.5)}>−</Button><Button variant="ghost" size="sm" onClick={() => setView({count:60,offset:0})}>Reset chart</Button></div>
    </div>
    <svg ref={surface} role="img" aria-label={`${instrument?.symbol ?? "Forex"} candlestick chart`} viewBox="0 0 900 360" className="h-64 w-full touch-none select-none sm:h-96" onPointerDown={e => { e.currentTarget.setPointerCapture(e.pointerId); pointers.current.set(e.pointerId,{x:e.clientX,y:e.clientY}); gesture.current.x=e.clientX; gesture.current.distance=0; }} onPointerMove={pointer} onPointerUp={e => { pointers.current.delete(e.pointerId); gesture.current.distance=0; }} onPointerCancel={e => { pointers.current.delete(e.pointerId); gesture.current.distance=0; }}>
      <title>{instrument?.symbol} independently generated OHLC history</title>
      {[0,1,2,3,4].map(n => { const price = bottom+(top-bottom)*n/4; return <g key={n}><line x1="0" x2="810" y1={y(price)} y2={y(price)} stroke="var(--border)"/><text x="820" y={y(price)+4} fill="var(--muted-foreground)" fontSize="13">{priceText(instrument,price)}</text></g> })}
      {visible.map((c,i) => <g key={c.time} className={c.close>=c.open ? "text-success" : "text-destructive"}><line x1={(i+0.5)*dx} x2={(i+0.5)*dx} y1={y(c.high)} y2={y(c.low)} stroke="currentColor" strokeWidth="1.4"/><rect x={(i+0.5)*dx-dx*0.3} y={Math.min(y(c.open),y(c.close))} width={dx*0.6} height={Math.max(1.5,Math.abs(y(c.open)-y(c.close)))} fill="currentColor"/><title>{new Date(c.time*1000).toLocaleString()} · O {priceText(instrument,c.open)} H {priceText(instrument,c.high)} L {priceText(instrument,c.low)} C {priceText(instrument,c.close)}</title></g>)}
      {visible.filter((_,i) => i%Math.max(1,Math.floor(visible.length/5))===0).map(c => <text key={c.time} x={(visible.indexOf(c)+0.5)*dx} y="340" fill="var(--muted-foreground)" fontSize="13" textAnchor="middle">{new Date(c.time*1000).toLocaleTimeString("en-GB",{hour:"2-digit",minute:"2-digit"})}</text>)}
    </svg>
  </div>;
}
