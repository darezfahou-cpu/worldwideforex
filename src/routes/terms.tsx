import { createFileRoute } from "@tanstack/react-router";
import { LegalPage } from "@/components/site-chrome";

export const Route = createFileRoute("/terms")({
  head: () => ({
    meta: [
      { title: "Terms of use — Worldwide Forex Trading Company" },
      { name: "description", content: "The terms for using the Worldwide Forex Trading Company platform." },
      { property: "og:title", content: "Terms of use — Worldwide Forex Trading Company" },
      { property: "og:description", content: "The terms for using the Worldwide Forex Trading Company platform." },
      { property: "og:type", content: "article" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Page,
});

function Page() {
  return (
    <LegalPage title="Terms of use">
      <p>These terms are a starting draft and should be reviewed by a qualified legal adviser before the platform is offered to the public.</p>
      <h2>Your account</h2>
      <p>Each client registers an individual account and is responsible for keeping the password private. An account may be suspended by an administrator.</p>
      <h2>Simulated services</h2>
      <p>All balances, transactions and trades on this version of the platform are simulated and have no monetary value.</p>
      <h2>Acceptable use</h2>
      <p>You agree not to misuse the platform, attempt to access other clients&apos; information, or interfere with its operation.</p>
    </LegalPage>
  );
}
