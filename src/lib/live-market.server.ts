import { supabaseAdmin as db } from "@/integrations/supabase/client.server";
import { PAIRS } from "./market";
import { permitsCustomerDisplay } from "./live-market";

async function provider(path: string, params: Record<string, string> = {}) {
  const url = new URL(`https://connector-gateway.lovable.dev/udc_twelve_data${path}`);
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
  const response = await fetch(url, {
    headers: { Authorization: `Bearer ${process.env["LOVABLE_API_KEY"]}`, "X-Connection-Api-Key": process.env["UDC_TWELVE_DATA_API_KEY"] ?? "" },
    signal: AbortSignal.timeout(10000),
  });
  if (!response.ok) {
    const body = await response.text();
    console.error(`Twelve Data failed [${response.status}]: ${body}`);
    throw new Error(`Twelve Data returned ${response.status}`);
  }
  const body = await response.json() as Record<string, unknown>;
  if (body["status"] === "error") {
    console.error("Twelve Data:", body["message"]);
    throw new Error(String(body["message"] ?? "Provider request failed"));
  }
  return body;
}

export async function refreshQuotes() {
  if (!process.env["UDC_TWELVE_DATA_API_KEY"]) return;
  const { data: settings } = await db.from("platform_settings").select("settings").eq("id", 1).single();
  if (settings?.settings && typeof settings.settings === "object" && !Array.isArray(settings.settings) && settings.settings["live_enabled"] === false) return;
  const { data: claimed, error: claimError } = await db.rpc("claim_market_refresh");
  if (claimError) throw claimError;
  if (!claimed) return;
  try {
    const usage = await provider("/api_usage");
    const licensed = permitsCustomerDisplay(String(usage["plan_category"] ?? ""));
    if (!licensed) {
      await db.from("market_feed").update({ last_error: "Twelve Data is connected, but a business plan with customer display rights is required. Sample prices remain active.", last_success_at: null, refresh_seconds: 600, plan_checked_at: new Date().toISOString() }).eq("id", 1).throwOnError();
      return;
    }
    const quotes = await provider("/quote", { symbol: PAIRS.map(p => p.symbol).join(",") });
    const now = new Date().toISOString();
    const rows = PAIRS.map(p => {
      const q = quotes[p.symbol] as Record<string, unknown> | undefined;
      const price = Number(q?.["close"]);
      const time = Number(q?.["last_quote_at"] ?? q?.["timestamp"]);
      if (!Number.isFinite(price) || price <= 0 || !Number.isFinite(time)) throw new Error("Incomplete market quotes");
      return { pair: p.symbol, price, quoted_at: new Date(time * 1000).toISOString(), updated_at: now, percent_change: Number(q?.["percent_change"] ?? 0) };
    });
    await db.from("market_quotes").upsert(rows).throwOnError();
    await db.from("market_feed").update({ last_success_at: now, last_error: null, refresh_seconds: 60, plan_checked_at: now }).eq("id", 1).throwOnError();
  } catch (e) {
    console.error("Market refresh:", e instanceof Error ? e.message : "failed");
    await db.from("market_feed").update({ last_error: "Live market prices are temporarily unavailable. Sample prices remain active." }).eq("id", 1).throwOnError();
  }
}

export async function readMarket() {
  const { data: settings } = await db.from("platform_settings").select("settings").eq("id", 1).single();
  if (settings?.settings && typeof settings.settings === "object" && !Array.isArray(settings.settings) && settings.settings["live_enabled"] === false) return { quotes: [], error: "Live market-data refresh is disabled by the administrator. Sample prices remain active.", connected: !!process.env["UDC_TWELVE_DATA_API_KEY"] };
  await refreshQuotes();
  const { data: feed, error } = await db.from("market_feed").select("last_success_at,last_error,refresh_seconds").eq("id", 1).single();
  if (error) throw error;
  const { data: quotes, error: qError } = await db.from("market_quotes").select("*");
  if (qError) throw qError;
  return { quotes: quotes ?? [], error: feed.last_error, connected: !!process.env["UDC_TWELVE_DATA_API_KEY"] };
}

export async function readChart(pair: string, span: number) {
  const { data: feed } = await db.from("market_feed").select("last_success_at,last_error").eq("id", 1).single();
  if (!feed?.last_success_at || feed.last_error) return [];
  const { data: cached } = await db.from("market_candles").select("*").eq("pair", pair).eq("span", span).maybeSingle();
  if (cached && Date.now() - new Date(cached.updated_at).getTime() < 60000) return cached.points;
  try {
    const interval = span >= 86400 ? "15min" : span >= 14400 ? "5min" : "1min";
    const seconds = interval === "15min" ? 900 : interval === "5min" ? 300 : 60;
    const body = await provider("/time_series", { symbol: pair, interval, outputsize: String(Math.ceil(span / seconds) + 1), timezone: "UTC" });
    const values = body["values"] as Record<string, unknown>[] | undefined;
    if (!Array.isArray(values)) return [];
    const points = values.map(v => ({ t: Date.parse(String(v["datetime"]).replace(" ", "T") + "Z") / 1000, price: Number(v["close"]) })).filter(p => Number.isFinite(p.t) && Number.isFinite(p.price)).reverse();
    await db.from("market_candles").upsert({ pair, span, points, updated_at: new Date().toISOString() }).throwOnError();
    return points;
  } catch { return cached?.points ?? []; }
}
