import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { getMarket, getMarketChart } from "@/lib/live-market.functions";
import type { ChartPoint } from "@/lib/live-market";

export function useLiveMarket() {
  const fetchMarket = useServerFn(getMarket);
  return useQuery({ queryKey: ["live-market"], queryFn: () => fetchMarket(), staleTime: 30000, refetchInterval: 30000, retry: 1 });
}
export function useLiveChart(pair: string, span: number, enabled: boolean) {
  const fetchChart = useServerFn(getMarketChart);
  return useQuery({ queryKey: ["live-chart", pair, span], queryFn: async () => {
    const data = await fetchChart({ data: { pair, span } });
    return Array.isArray(data) ? data as ChartPoint[] : [];
  }, enabled, staleTime: 60000, refetchInterval: 60000, retry: 1 });
}
