import { Link } from "@tanstack/react-router";
import {
  BarChart3,
  Globe2,
  LayoutDashboard,
  LineChart,
  ListChecks,
  Lock,
  ShieldCheck,
  Smartphone,
  UserCheck,
  Wallet,
} from "lucide-react";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Button } from "@/components/ui/button";
import { SampleDataBadge } from "@/components/brand";
import { SiteFooter, SiteHeader } from "@/components/site-chrome";
import { PublicActivity } from "@/components/public-activity";
import { Sparkline } from "@/components/sparkline";
import { formatPrice, PAIRS, priceSeries, samplePrice } from "@/lib/market";
import { cn } from "@/lib/utils";

import { useWebsite } from "@/components/website-provider";
// A fixed moment, so the server and the browser render the same sample figures.
const SNAPSHOT = 1_796_000_000;

const services = [
  { icon: Globe2, title: "Major currency pairs", text: "Follow and trade EUR/USD, GBP/USD, USD/JPY, AUD/USD and other major pairs from one screen." },
  { icon: LineChart, title: "Interactive charts", text: "Clear price charts with selectable time ranges to read each market at a glance." },
  { icon: Wallet, title: "Client wallet", text: "Request deposits and withdrawals and follow each one from Pending to Approved or Rejected." },
  { icon: LayoutDashboard, title: "Personal dashboard", text: "Your balance, available funds, open positions and recent activity in one organised view." },
  { icon: ListChecks, title: "Full history", text: "Every transaction and every closed trade is recorded and available whenever you need it." },
  { icon: Smartphone, title: "Built for mobile", text: "The whole platform works on phone, tablet and desktop without installing anything." },
];

const reasons = [
  { icon: UserCheck, title: "Your own account", text: "Each client has an individual account with a unique account ID and a private dashboard." },
  { icon: Lock, title: "Private by design", text: "Clients can only ever see their own profile, balance, transactions and trades." },
  { icon: ShieldCheck, title: "Reviewed transactions", text: "Deposit and withdrawal requests are reviewed by an administrator before a balance changes." },
  { icon: BarChart3, title: "Honest about what is simulated", text: "Simulated balances and sample prices are clearly labelled wherever they appear." },
];

const insights = [
  { tag: "Education", title: "What moves a currency pair", text: "Interest-rate expectations, inflation data and risk appetite are the main drivers behind major pairs." },
  { tag: "Education", title: "Reading the trading sessions", text: "Liquidity tends to be highest when the London and New York sessions overlap." },
  { tag: "Education", title: "Position size and risk", text: "Deciding how much to risk per trade before entering matters more than any single forecast." },
];

const faqs = [
  { q: "Is the money in my account real?", a: "No. This version of the platform uses a simulated balance. New accounts start with a demo credit, and deposits, withdrawals and trading results are simulated records, not real money or investment returns." },
  { q: "Are the market prices live?", a: "Not yet. Prices are sample data and are labelled that way. Live prices can be shown once a market data provider is connected." },
  { q: "How do I open an account?", a: "Choose Get Started, enter your full name, email address, phone number and a password, and you are taken straight to your dashboard." },
  { q: "How do deposits and withdrawals work?", a: "You submit a request from your wallet. It shows as Pending until an administrator approves or rejects it, and your balance only changes on approval." },
  { q: "Who can see my information?", a: "Only you and the platform administrators. Other clients cannot access your profile, balance or history." },
  { q: "Is Worldwide Forex Trading Company licensed or regulated?", a: "This website makes no claim of a licence or regulatory authorisation. Any such credentials would be published here only once verified." },
];

export function HomePage() {
  const {content}=useWebsite();
  const shownServices=services.map((item,i)=>({...item,...content.services?.[i]}));
  const shownReasons=reasons.map((item,i)=>({...item,...content.reasons?.[i]}));
  const shownInsights=insights.map((item,i)=>({...item,...content.insights?.[i]}));
  const shownFaqs=content.faqs ?? faqs;
  const hero = priceSeries("EUR/USD", SNAPSHOT, 14400, 80).map((p) => p.price);
  return (
    <div className="min-h-screen">
      <SiteHeader />
      {content.announcement && <p className="border-b bg-primary/10 px-4 py-3 text-center text-sm text-primary">{content.announcement}</p>}
      <main>
        <section className="bg-hero relative isolate border-b">
          {content.hero_image && <img src={content.hero_image} alt="" width={1920} height={1080} fetchPriority="high" className="absolute inset-0 -z-10 size-full object-cover opacity-20" />}
          <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 py-16 sm:px-6 lg:grid-cols-[1.1fr_1fr] lg:py-24">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.25em] text-primary">
                {content.hero_eyebrow || "Worldwide Forex Trading Company"}
              </p>
              <h1 className="mt-4 text-4xl font-semibold leading-tight sm:text-5xl lg:text-6xl">
                {content.hero_title || <>Trade the Global Markets With <span className="text-primary">Confidence.</span></>}
              </h1>
              <p className="mt-5 max-w-xl text-base leading-relaxed text-muted-foreground sm:text-lg">
                {content.hero_text || "A modern forex platform with a personal client account, a clear wallet and a professional market dashboard — currently running on a simulated balance and sample prices."}
              </p>
              <div className="mt-8 flex flex-wrap gap-3">
                <Button asChild size="lg">
                  <Link to="/auth" search={{ mode: "register" }}>Get Started</Link>
                </Button>
                <Button asChild size="lg" variant="outline">
                  <Link to="/auth">Login</Link>
                </Button>
              </div>
            </div>
            <div className="rounded-2xl border bg-card p-5 shadow-card">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold">EUR/USD</p>
                  <p className="tnum text-2xl font-semibold">{formatPrice("EUR/USD", hero.at(-1) ?? 0)}</p>
                </div>
                <SampleDataBadge />
              </div>
              <Sparkline values={hero} className="mt-4 h-40" />
              <div className="mt-4 grid grid-cols-3 gap-3 border-t pt-4">
                {PAIRS.slice(1, 4).map((p) => (
                  <div key={p.symbol} className="min-w-0">
                    <p className="truncate text-xs text-muted-foreground">{p.symbol}</p>
                    <p className="tnum truncate text-sm font-medium">
                      {formatPrice(p.symbol, samplePrice(p.symbol, SNAPSHOT))}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        <section id="services" className="mx-auto max-w-6xl scroll-mt-20 px-4 py-16 sm:px-6">
          <SectionHead eyebrow="Services" title={content.services_title || "Everything you need to trade forex"} />
          <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {shownServices.map((s) => (
              <article key={s.title} className="rounded-xl border bg-card p-5 shadow-card">
                <s.icon className="size-6 text-primary" />
                <h3 className="mt-4 font-semibold">{s.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{s.text}</p>
              </article>
            ))}
          </div>
        </section>

        <section id="markets" className="scroll-mt-20 border-y bg-card/40">
          <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
            <SectionHead eyebrow="Market insights" title={content.markets_title || "A view across the major pairs"} />
            <div className="mt-10 grid gap-6 lg:grid-cols-[1.2fr_1fr]">
              <div className="rounded-xl border bg-card p-5 shadow-card">
                <div className="mb-3 flex items-center justify-between gap-3">
                  <h3 className="font-semibold">Market overview</h3>
                  <SampleDataBadge />
                </div>
                <ul className="divide-y">
                  {PAIRS.map((p) => {
                    const series = priceSeries(p.symbol, SNAPSHOT, 14400, 40).map((x) => x.price);
                    const last = series.at(-1) ?? 0;
                    const first = series[0] ?? last;
                    const change = ((last - first) / first) * 100;
                    return (
                      <li key={p.symbol} className="grid grid-cols-[minmax(0,1fr)_5rem_auto] items-center gap-3 py-3">
                        <div className="min-w-0">
                          <p className="font-medium">{p.symbol}</p>
                          <p className="truncate text-xs text-muted-foreground">{p.name}</p>
                        </div>
                        <Sparkline values={series} fill={false} className="h-8" />
                        <div className="text-right">
                          <p className="tnum text-sm font-medium">{formatPrice(p.symbol, last)}</p>
                          <p className={cn("tnum text-xs", change >= 0 ? "text-success" : "text-destructive")}>
                            {change >= 0 ? "+" : ""}
                            {change.toFixed(2)}%
                          </p>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </div>
              <div className="space-y-4">
                {shownInsights.map((i) => (
                  <article key={i.title} className="rounded-xl border bg-card p-5 shadow-card">
                    <p className="text-[10px] font-semibold uppercase tracking-widest text-primary">{i.tag}</p>
                    <h3 className="mt-2 font-semibold">{i.title}</h3>
                    <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{i.text}</p>
                  </article>
                ))}
              </div>
            </div>
          </div>
        </section>

        <section id="why-us" className="mx-auto max-w-6xl scroll-mt-20 px-4 py-16 sm:px-6">
          <SectionHead eyebrow="Why choose us" title={content.why_title || "Clear, private and straightforward"} />
          <div className="mt-10 grid gap-4 sm:grid-cols-2">
            {shownReasons.map((r) => (
              <article key={r.title} className="grid grid-cols-[auto_minmax(0,1fr)] gap-4 rounded-xl border bg-card p-5 shadow-card">
                <span className="flex size-11 items-center justify-center rounded-lg bg-primary/10">
                  <r.icon className="size-5 text-primary" />
                </span>
                <div>
                  <h3 className="font-semibold">{r.title}</h3>
                  <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{r.text}</p>
                </div>
              </article>
            ))}
          </div>
        </section>

        <section id="faq" className="scroll-mt-20 border-t bg-card/40">
          <div className="mx-auto max-w-3xl px-4 py-16 sm:px-6">
            <SectionHead eyebrow="FAQ" title={content.faq_title || "Frequently asked questions"} />
            <Accordion type="single" collapsible className="mt-8">
              {shownFaqs.map((f) => (
                <AccordionItem key={f.q} value={f.q}>
                  <AccordionTrigger className="text-left">{f.q}</AccordionTrigger>
                  <AccordionContent className="leading-relaxed text-muted-foreground">{f.a}</AccordionContent>
                </AccordionItem>
              ))}
            </Accordion>
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
          <div className="bg-hero rounded-2xl border bg-card p-8 text-center shadow-card sm:p-12">
            <h2 className="text-3xl font-semibold sm:text-4xl">{content.cta_title || "Open your account in under a minute"}</h2>
            <p className="mx-auto mt-3 max-w-xl text-muted-foreground">
              {content.cta_text || "Register with your name, email, phone number and a password. No extra steps."}
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <Button asChild size="lg">
                <Link to="/auth" search={{ mode: "register" }}>Get Started</Link>
              </Button>
              <Button asChild size="lg" variant="outline">
                <Link to="/auth">Login</Link>
              </Button>
            </div>
          </div>
        </section>
        <PublicActivity />
      </main>
      <SiteFooter />
    </div>
  );
}

function SectionHead({ eyebrow, title }: { eyebrow: string; title: string }) {
  return (
    <div className="max-w-2xl">
      <p className="text-xs font-semibold uppercase tracking-[0.25em] text-primary">{eyebrow}</p>
      <h2 className="mt-3 text-3xl font-semibold sm:text-4xl">{title}</h2>
    </div>
  );
}
