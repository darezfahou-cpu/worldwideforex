import { createFileRoute } from "@tanstack/react-router";
import { LegalPage } from "@/components/site-chrome";

export const Route = createFileRoute("/risk-disclosure")({
  head: () => ({
    meta: [
      { title: "Risk disclosure — Worldwide Forex Trading Company" },
      { name: "description", content: "The risks of trading foreign exchange and what is simulated on this platform." },
      { property: "og:title", content: "Risk disclosure — Worldwide Forex Trading Company" },
      { property: "og:description", content: "The risks of trading foreign exchange and what is simulated on this platform." },
      { property: "og:type", content: "article" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Page,
});

function Page() {
  return (
    <LegalPage title="Risk disclosure">
      <p>Trading foreign exchange on margin carries a high level of risk and may not be suitable for everyone. Leverage can work against you as well as for you, and you can lose more than the amount you put in.</p>
      <h2>Simulated platform</h2>
      <p>This version of the platform is a simulation. Account balances, deposits, withdrawals, trades and their results are demonstration records. No real money is held, traded or paid out, and simulated results are not investment returns.</p>
      <h2>Sample market data</h2>
      <p>Prices and charts are sample data, not live market quotes, and must not be used to make real trading decisions.</p>
      <h2>No advice, no regulatory claim</h2>
      <p>Nothing on this website is investment, legal or tax advice. This website makes no claim that the company is licensed, regulated or authorised to manage investments.</p>
    </LegalPage>
  );
}
